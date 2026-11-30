import { Response } from 'express';
import { Booking } from '../models/Booking.js';
import { Prescription } from '../models/Prescription.js';
import { clinicDb, getTodayString, isValidAppointmentDate } from '../db/database.js';
import type { BookingSession } from '../db/database.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { AuditLog } from '../models/AuditLog.js';
import { Server as SocketIOServer } from 'socket.io';

const DAILY_TOKEN_CAPACITY = 40;
const BOOKING_SESSIONS: BookingSession[] = ['morning', 'afternoon', 'evening'];

export async function getAvailableTokens(req: AuthRequest, res: Response): Promise<void> {
  try {
    const today = (req.query.date as string) || getTodayString();
    const requestedSession = req.query.session as BookingSession | undefined;
    if (requestedSession && !BOOKING_SESSIONS.includes(requestedSession)) {
      res.status(400).json({ success: false, message: 'Choose a valid clinic session.' });
      return;
    }
    const dayBookings = await Booking.find({ visitDate: today });
    const sessionBookings = requestedSession
      ? dayBookings.filter(b => b.session === requestedSession)
      : dayBookings;

    const activeBookings = dayBookings.filter(b => b.queueStatus !== 'CANCELLED');
    const totalBooked = activeBookings.length;
    const remainingCapacity = Math.max(0, DAILY_TOKEN_CAPACITY - totalBooked);

    // Current serving token
    const servingBooking = sessionBookings.find(b => b.queueStatus === 'SERVING');
    const waitingCount = sessionBookings.filter(b => b.queueStatus === 'WAITING').length;

    res.status(200).json({
      success: true,
      visitDate: today,
      clinicName: "Dr. Rajeev's Skin Clinic",
      dailyCapacity: DAILY_TOKEN_CAPACITY,
      session: requestedSession,
      totalBooked,
      remainingCapacity,
      isOpen: remainingCapacity > 0,
      currentlyServingToken: servingBooking ? servingBooking.tokenNumber : null,
      currentlyServingPatient: servingBooking ? servingBooking.patientName : null,
      waitingCount
    });
  } catch (error: any) {
    console.error('getAvailableTokens error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve available tokens.' });
  }
}

export function createBookTokenHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, message: 'Authentication required.' });
        return;
      }

      const visitDate = req.body.visitDate as string;
      const session = req.body.session as BookingSession;
      if (!isValidAppointmentDate(visitDate)) {
        res.status(400).json({ success: false, message: 'Choose today or a future Monday through Saturday.' });
        return;
      }
      if (!BOOKING_SESSIONS.includes(session)) {
        res.status(400).json({ success: false, message: 'Choose a valid clinic session.' });
        return;
      }
      const patientId = req.user.id;
      const patientName = req.user.fullName;
      const patientContact = req.body.patientContact || '';
      const notes = req.body.notes || '';

      // Check duplicate active booking for this patient on this date
      const existing = await Booking.findOne({
        patientId,
        visitDate
      });

      if (existing && existing.queueStatus !== 'CANCELLED') {
        res.status(409).json({
          success: false,
          message: `You already hold active Token #${existing.tokenNumber} for ${visitDate}. Duplicate bookings are not permitted under clinic policy.`,
          booking: existing
        });
        return;
      }

      // Check daily capacity limit (40)
      const dayBookings = await Booking.find({ visitDate });
      const activeCount = dayBookings.filter(b => b.queueStatus !== 'CANCELLED').length;
      if (activeCount >= DAILY_TOKEN_CAPACITY) {
        res.status(400).json({
          success: false,
          message: `Daily token capacity (${DAILY_TOKEN_CAPACITY}) for ${visitDate} has been reached. Please choose another date.`
        });
        return;
      }

      // Atomic token allocation
      const nextTokenNumber = await clinicDb.allocateNextToken(visitDate, session);

      const newBooking = await Booking.create({
        patientId,
        patientName,
        patientContact,
        visitDate,
        session,
        tokenNumber: nextTokenNumber,
        bookingSource: 'online',
        queueStatus: 'WAITING',
        manualFeeStatus: {
          amount: 500,
          status: 'due',
          method: 'Cash'
        },
        notes
      });

      await AuditLog.create({
        actorId: req.user.id,
        actorName: req.user.fullName,
        action: 'TOKEN_BOOKED_ONLINE',
        targetRecord: newBooking._id,
        details: { tokenNumber: nextTokenNumber, visitDate, session }
      });

      // Broadcast real-time queue update via Socket.IO
      io.emit('queue:updated', {
        action: 'NEW_BOOKING',
        tokenNumber: nextTokenNumber,
        visitDate,
        session,
        booking: newBooking
      });

      res.status(201).json({
        success: true,
        message: `Token #${nextTokenNumber} booked for ${visitDate} (${session}).`,
        booking: newBooking
      });
    } catch (error: any) {
      console.error('bookToken error:', error);
      res.status(500).json({ success: false, message: 'Failed to book token.' });
    }
  };
}

export async function getMyQueueStatus(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const today = (req.query.date as string) || getTodayString();
    const dayBookings = await Booking.find({ visitDate: today });

    const myBooking = dayBookings.find(b => b.patientId === req.user!.id && b.queueStatus !== 'CANCELLED');
    const sessionBookings = myBooking
      ? dayBookings.filter(b => b.session === myBooking.session)
      : dayBookings;
    const serving = sessionBookings.find(b => b.queueStatus === 'SERVING');

    let patientsAhead = 0;
    if (myBooking && myBooking.queueStatus === 'WAITING') {
      patientsAhead = sessionBookings.filter(
        b => b.queueStatus === 'WAITING' && b.tokenNumber < myBooking.tokenNumber
      ).length + (serving ? 1 : 0);
    }

    const estimatedWaitMinutes = patientsAhead * 10; // ~10 min average dermatology consultation

    res.status(200).json({
      success: true,
      visitDate: today,
      myBooking: myBooking || null,
      currentlyServing: serving ? {
        tokenNumber: serving.tokenNumber,
        patientName: serving.patientName,
        calledAt: serving.calledAt
      } : null,
      patientsAhead,
      estimatedWaitMinutes,
      totalWaiting: dayBookings.filter(b => b.queueStatus === 'WAITING').length,
      totalCompleted: dayBookings.filter(b => b.queueStatus === 'COMPLETED').length
    });
  } catch (error: any) {
    console.error('getMyQueueStatus error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve queue status.' });
  }
}

export async function getMyPrescriptions(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Authentication required.' });
      return;
    }

    const prescriptions = await Prescription.find({ patientId: req.user.id });
    res.status(200).json({
      success: true,
      prescriptions
    });
  } catch (error: any) {
    console.error('getMyPrescriptions error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve prescriptions.' });
  }
}
