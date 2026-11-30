import { Response } from 'express';
import { Booking } from '../models/Booking.js';
import { AuditLog } from '../models/AuditLog.js';
import { clinicDb, getTodayString, isValidAppointmentDate } from '../db/database.js';
import type { BookingSession } from '../db/database.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { Server as SocketIOServer } from 'socket.io';

const DAILY_TOKEN_CAPACITY = 40;

export async function getAdminQueue(req: AuthRequest, res: Response): Promise<void> {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const visitDate = (req.query.date as string) || getTodayString();
    const dayBookings = await Booking.find({ visitDate });

    const totalPatients = dayBookings.length;
    const serving = dayBookings.find(b => b.queueStatus === 'SERVING') || null;
    const waitingList = dayBookings.filter(b => b.queueStatus === 'WAITING');
    const absentList = dayBookings.filter(b => b.queueStatus === 'ABSENT');
    const completedList = dayBookings.filter(b => b.queueStatus === 'COMPLETED');
    const walkinCount = dayBookings.filter(b => b.bookingSource === 'walkin').length;
    const onlineCount = dayBookings.filter(b => b.bookingSource === 'online').length;

    // Next waiting token
    const nextWaiting = waitingList.length > 0 ? waitingList[0] : null;

    res.status(200).json({
      success: true,
      visitDate,
      stats: {
        totalPatients,
        capacity: DAILY_TOKEN_CAPACITY,
        servingToken: serving ? serving.tokenNumber : null,
        servingPatient: serving ? serving.patientName : null,
        waitingCount: waitingList.length,
        walkinCount,
        onlineCount,
        absentCount: absentList.length,
        completedCount: completedList.length
      },
      serving,
      nextWaiting,
      bookings: dayBookings,
      waitingList,
      absentList,
      completedList
    });
  } catch (error: any) {
    console.error('getAdminQueue error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve admin queue.' });
  }
}

export function createCallNextHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const visitDate = (req.body.visitDate as string) || getTodayString();
      const targetTokenNumber = req.body.tokenNumber ? Number(req.body.tokenNumber) : null;
      const requestedBooking = req.body.bookingId ? await Booking.findById(req.body.bookingId) : null;
      const session = req.body.session || requestedBooking?.session;

      const dayBookings = await Booking.find({ visitDate, ...(session ? { session } : {}) });

      // 1. Current serving token -> mark COMPLETED
      const currentServing = dayBookings.find(b => b.queueStatus === 'SERVING');
      if (currentServing) {
        await Booking.updateById(currentServing._id, {
          queueStatus: 'COMPLETED',
          completedAt: new Date().toISOString()
        });
      }

      // 2. Find next token to call
      let nextToServe = null;
      if (requestedBooking && requestedBooking.visitDate === visitDate) {
        nextToServe = dayBookings.find(b => b._id === requestedBooking._id && (b.queueStatus === 'WAITING' || b.queueStatus === 'ABSENT'));
      } else if (targetTokenNumber) {
        nextToServe = dayBookings.find(b => b.tokenNumber === targetTokenNumber && (b.queueStatus === 'WAITING' || b.queueStatus === 'ABSENT'));
      } else {
        const waitingList = dayBookings.filter(b => b.queueStatus === 'WAITING');
        if (waitingList.length > 0) {
          nextToServe = waitingList[0];
        }
      }

      let updatedServing = null;
      if (nextToServe) {
        updatedServing = await Booking.updateById(nextToServe._id, {
          queueStatus: 'SERVING',
          calledAt: new Date().toISOString()
        });

        await AuditLog.create({
          actorId: req.user?.id || 'admin',
          actorName: req.user?.fullName || 'Dr. Rajeev',
          action: 'CALL_NEXT',
          targetRecord: nextToServe._id,
          details: {
            tokenNumber: nextToServe.tokenNumber,
            patientName: nextToServe.patientName,
            previousServing: currentServing?.tokenNumber || null
          }
        });
      }

      // Broadcast update to all connected clients
      io.emit('queue:updated', {
        action: 'CALL_NEXT',
        visitDate,
        session,
        calledToken: updatedServing?.tokenNumber || null,
        previousToken: currentServing?.tokenNumber || null
      });

      res.status(200).json({
        success: true,
        message: updatedServing
          ? `Now serving Token #${updatedServing.tokenNumber} (${updatedServing.patientName})`
          : currentServing
          ? `Consultation for Token #${currentServing.tokenNumber} (${currentServing.patientName}) completed.`
          : 'All waiting tokens have been served.',
        serving: updatedServing,
        previousCompleted: currentServing
      });
    } catch (error: any) {
      console.error('callNext error:', error);
      res.status(500).json({ success: false, message: 'Failed to advance queue.' });
    }
  };
}

export function createCompleteConsultationHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const visitDate = (req.body?.visitDate as string) || getTodayString();
      const tokenNumber = req.body?.tokenNumber ? Number(req.body.tokenNumber) : null;
      const requestedBooking = req.body?.bookingId ? await Booking.findById(req.body.bookingId) : null;
      const session = req.body?.session || requestedBooking?.session;

      const dayBookings = await Booking.find({ visitDate, ...(session ? { session } : {}) });

      let targetBooking = null;
      if (requestedBooking && requestedBooking.visitDate === visitDate) {
        targetBooking = dayBookings.find(b => b._id === requestedBooking._id);
      } else if (tokenNumber) {
        targetBooking = dayBookings.find(b => b.tokenNumber === tokenNumber);
      } else {
        // If not specified, complete the currently SERVING patient
        targetBooking = dayBookings.find(b => b.queueStatus === 'SERVING');
      }

      // If still not found, search all bookings for visitDate regardless of session
      if (!targetBooking) {
        const allDayBookings = await Booking.find({ visitDate });
        targetBooking = allDayBookings.find(b => b.queueStatus === 'SERVING');
      }

      if (!targetBooking) {
        res.status(404).json({
          success: false,
          message: 'No active patient consultation found in cabin to complete.'
        });
        return;
      }

      const updatedCompleted = await Booking.updateById(targetBooking._id, {
        queueStatus: 'COMPLETED',
        completedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Dr. Rajeev',
        action: 'COMPLETE_CONSULTATION',
        targetRecord: targetBooking._id,
        details: { tokenNumber: targetBooking.tokenNumber, patientName: targetBooking.patientName }
      });

      // Broadcast update to all connected clients
      io.emit('queue:updated', {
        action: 'COMPLETE_CONSULTATION',
        visitDate,
        session: targetBooking.session,
        completedToken: targetBooking.tokenNumber
      });

      res.status(200).json({
        success: true,
        message: `Consultation for Token #${targetBooking.tokenNumber} (${targetBooking.patientName}) marked as completed.`,
        booking: updatedCompleted
      });
      return;
    } catch (error: any) {
      console.error('completeConsultation error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to complete consultation: ' + (error?.message || 'Server error')
      });
      return;
    }
  };
}

export function createMarkAbsentHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const visitDate = (req.body.visitDate as string) || getTodayString();
      const tokenNumber = req.body.tokenNumber ? Number(req.body.tokenNumber) : null;
      const requestedBooking = req.body.bookingId ? await Booking.findById(req.body.bookingId) : null;
      const session = req.body.session || requestedBooking?.session;

      const dayBookings = await Booking.find({ visitDate, ...(session ? { session } : {}) });

      let targetBooking = null;
      if (requestedBooking && requestedBooking.visitDate === visitDate) {
        targetBooking = dayBookings.find(b => b._id === requestedBooking._id);
      } else if (tokenNumber) {
        targetBooking = dayBookings.find(b => b.tokenNumber === tokenNumber);
      } else {
        // If not specified, mark the currently SERVING patient as absent
        targetBooking = dayBookings.find(b => b.queueStatus === 'SERVING');
      }

      if (!targetBooking) {
        res.status(404).json({ success: false, message: 'No active patient found to mark absent.' });
        return;
      }

      const updatedAbsent = await Booking.updateById(targetBooking._id, {
        queueStatus: 'ABSENT',
        updatedAt: new Date().toISOString()
      });

      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Dr. Rajeev',
        action: 'MARK_ABSENT',
        targetRecord: targetBooking._id,
        details: { tokenNumber: targetBooking.tokenNumber, patientName: targetBooking.patientName }
      });

      // Broadcast update
      io.emit('queue:updated', {
        action: 'MARK_ABSENT',
        visitDate,
        session,
        absentToken: targetBooking.tokenNumber
      });

      res.status(200).json({
        success: true,
        message: `Token #${targetBooking.tokenNumber} (${targetBooking.patientName}) marked as ABSENT.`,
        booking: updatedAbsent
      });
    } catch (error: any) {
      console.error('markAbsent error:', error);
      res.status(500).json({ success: false, message: 'Failed to mark patient absent.' });
    }
  };
}

export function createRecallAbsentHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { bookingId, visitDate } = req.body;
      const booking = await Booking.findById(bookingId);

      if (!booking) {
        res.status(404).json({ success: false, message: 'Booking not found.' });
        return;
      }

      const updated = await Booking.updateById(booking._id, {
        queueStatus: 'WAITING',
        updatedAt: new Date().toISOString()
      });

      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Dr. Rajeev',
        action: 'RECALL_ABSENT',
        targetRecord: booking._id,
        details: { tokenNumber: booking.tokenNumber, patientName: booking.patientName }
      });

      io.emit('queue:updated', {
        action: 'RECALL_ABSENT',
        visitDate: visitDate || booking.visitDate,
        recalledToken: booking.tokenNumber
      });

      res.status(200).json({
        success: true,
        message: `Token #${booking.tokenNumber} recalled back to WAITING status.`,
        booking: updated
      });
    } catch (error: any) {
      console.error('recallAbsent error:', error);
      res.status(500).json({ success: false, message: 'Failed to recall patient.' });
    }
  };
}

export function createWalkinHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { fullName, patientContact, residentialAddress, notes, visitDate, session } = req.body;

      if (!fullName) {
        res.status(400).json({ success: false, message: 'Patient full name is required for walk-in.' });
        return;
      }

      const dateStr = visitDate || getTodayString();
      const bookingSession = (session || 'morning') as BookingSession;
      if (!isValidAppointmentDate(dateStr)) {
        res.status(400).json({ success: false, message: 'Choose today or a future Monday through Saturday.' });
        return;
      }
      if (!['morning', 'afternoon', 'evening'].includes(bookingSession)) {
        res.status(400).json({ success: false, message: 'Choose a valid clinic session.' });
        return;
      }
      const dayBookings = await Booking.find({ visitDate: dateStr });
      const activeCount = dayBookings.filter(booking => booking.queueStatus !== 'CANCELLED').length;

      if (activeCount >= DAILY_TOKEN_CAPACITY) {
        res.status(400).json({
          success: false,
          message: `Daily token capacity (${DAILY_TOKEN_CAPACITY}) has been reached for ${dateStr}.`
        });
        return;
      }

      const nextTokenNumber = await clinicDb.allocateNextToken(dateStr, bookingSession);

      const walkinBooking = await Booking.create({
        patientId: `walkin_${Date.now()}`,
        patientName: fullName.trim(),
        patientContact: patientContact || '',
        patientAddress: residentialAddress || '',
        visitDate: dateStr,
        session: bookingSession,
        tokenNumber: nextTokenNumber,
        bookingSource: 'walkin',
        queueStatus: 'WAITING',
        manualFeeStatus: {
          amount: 500,
          status: 'collected', // default collected for walk-in frontdesk
          method: 'Cash'
        },
        notes: notes || 'Walk-in registration at reception'
      });

      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Clinic Staff',
        action: 'WALKIN_REGISTER',
        targetRecord: walkinBooking._id,
        details: { tokenNumber: nextTokenNumber, visitDate: dateStr, session: bookingSession, patientName: fullName }
      });

      io.emit('queue:updated', {
        action: 'WALKIN_REGISTER',
        visitDate: dateStr,
        session: bookingSession,
        tokenNumber: nextTokenNumber,
        booking: walkinBooking
      });

      res.status(201).json({
        success: true,
        message: `Walk-in Token #${nextTokenNumber} registered successfully for ${fullName}.`,
        booking: walkinBooking
      });
    } catch (error: any) {
      console.error('walkin error:', error);
      res.status(500).json({ success: false, message: 'Failed to register walk-in.' });
    }
  };
}

export function createManualFeeHandler(io: SocketIOServer) {
  return async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { bookingId, status, method, amount } = req.body;

      if (!bookingId) {
        res.status(400).json({ success: false, message: 'Booking ID is required.' });
        return;
      }

      const booking = await Booking.findById(bookingId);
      if (!booking) {
        res.status(404).json({ success: false, message: 'Booking not found.' });
        return;
      }

      const updatedFeeStatus = {
        amount: amount !== undefined ? Number(amount) : booking.manualFeeStatus.amount,
        status: status || (booking.manualFeeStatus.status === 'collected' ? 'due' : 'collected'),
        method: method || booking.manualFeeStatus.method || 'Cash'
      };

      const updated = await Booking.updateById(bookingId, {
        manualFeeStatus: updatedFeeStatus
      });

      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Staff',
        action: 'MANUAL_FEE_UPDATE',
        targetRecord: bookingId,
        details: { tokenNumber: booking.tokenNumber, newFeeStatus: updatedFeeStatus }
      });

      io.emit('queue:updated', {
        action: 'FEE_UPDATED',
        bookingId,
        feeStatus: updatedFeeStatus
      });

      res.status(200).json({
        success: true,
        message: `Fee status updated to ${updatedFeeStatus.status.toUpperCase()} (${updatedFeeStatus.method}).`,
        booking: updated
      });
    } catch (error: any) {
      console.error('manualFee error:', error);
      res.status(500).json({ success: false, message: 'Failed to update fee record.' });
    }
  };
}

export async function getAuditLogs(req: AuthRequest, res: Response): Promise<void> {
  try {
    const logs = await AuditLog.find(50);
    res.status(200).json({ success: true, logs });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs.' });
  }
}
