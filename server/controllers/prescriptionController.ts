import { Response } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { Prescription } from '../models/Prescription.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { UPLOAD_DIR } from '../db/database.js';
import { AuthRequest } from '../middleware/authMiddleware.js';

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    // 1. ഫയലിന്റെ യഥാർത്ഥ എക്സ്റ്റൻഷൻ എടുക്കുന്നു
    let ext = path.extname(file.originalname);
    
    // WhatsApp ഇമേജുകൾക്ക് എക്സ്റ്റൻഷൻ ഇല്ലെങ്കിൽ, അത് നമ്മൾ ചേർത്ത് കൊടുക്കുന്നു
    if (!ext) {
      if (file.mimetype === 'image/jpeg') ext = '.jpg';
      else if (file.mimetype === 'image/png') ext = '.png';
      else if (file.mimetype === 'image/webp') ext = '.webp';
      else if (file.mimetype === 'application/pdf') ext = '.pdf';
      else ext = '.txt';
    }

    const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1e9)}`;
    cb(null, `rx_${uniqueSuffix}${ext}`);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB limit
  fileFilter: (req, file, cb) => {
    // Allowed mime types: PDF, PNG, JPG, JPEG, TXT
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, JPG, PNG, WEBP, and TXT files are supported for prescriptions.'));
    }
  }
});

export async function uploadPrescription(req: AuthRequest, res: Response): Promise<void> {
  try {
    const file = req.file;
    if (!file) {
      res.status(400).json({ success: false, message: 'Prescription document file is required.' });
      return;
    }

    const { patientId, bookingId, notes, tokenNumber } = req.body;

    if (!patientId) {
      res.status(400).json({ success: false, message: 'Patient ID is required.' });
      return;
    }

    // Resolve patient details
    let patientName = 'Patient';
    const patientUser = await User.findById(patientId);
    if (patientUser) {
      patientName = patientUser.fullName;
    } else if (bookingId) {
      const booking = await Booking.findById(bookingId);
      if (booking) {
        patientName = booking.patientName;
      }
    }

    const newPrescription = await Prescription.create({
      patientId,
      patientName,
      bookingId: bookingId || undefined,
      tokenNumber: tokenNumber ? Number(tokenNumber) : undefined,
      filename: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      notes: notes || '',
      uploadedBy: req.user?.fullName || 'Dr. Rajeev Sharma'
    });

    await AuditLog.create({
      actorId: req.user?.id || 'admin',
      actorName: req.user?.fullName || 'Dr. Rajeev',
      action: 'UPLOAD_PRESCRIPTION',
      targetRecord: newPrescription._id,
      details: { patientName, originalName: file.originalname }
    });

    res.status(201).json({
      success: true,
      message: 'Prescription uploaded and saved securely.',
      prescription: newPrescription
    });
  } catch (error: any) {
    console.error('uploadPrescription error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to upload prescription.' });
  }
}

export async function downloadPrescription(req: AuthRequest, res: Response): Promise<void> {
  try {
    const rxId = req.params.id;
    const prescription = await Prescription.findById(rxId);

    if (!prescription) {
      res.status(404).json({ success: false, message: 'Prescription record not found.' });
      return;
    }

    // RBAC Ownership check: user must be admin or the prescription's owner
    if (req.user?.role !== 'admin' && req.user?.id !== prescription.patientId) {
      res.status(403).json({ success: false, message: 'Access denied. You can only view your own prescriptions.' });
      return;
    }

    const filePath = path.resolve(UPLOAD_DIR, prescription.filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ success: false, message: 'Physical prescription file not found on server.' });
      return;
    }

    // 2. ഫയൽ ഡൗൺലോഡ് ചെയ്യുമ്പോൾ എക്സ്റ്റൻഷൻ ഉണ്ടെന്ന് ഉറപ്പുവരുത്താൻ
    let downloadName = prescription.originalName;
    if (!path.extname(downloadName)) {
      if (prescription.mimeType === 'image/jpeg') downloadName += '.jpg';
      else if (prescription.mimeType === 'image/png') downloadName += '.png';
      else if (prescription.mimeType === 'image/webp') downloadName += '.webp';
      else if (prescription.mimeType === 'application/pdf') downloadName += '.pdf';
    }

    res.setHeader('Content-Type', prescription.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${downloadName}"`);
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (error: any) {
    console.error('downloadPrescription error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve prescription file.' });
  }
}

export async function deletePrescription(req: AuthRequest, res: Response): Promise<void> {
  try {
    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      res.status(404).json({ success: false, message: 'Prescription record not found.' });
      return;
    }

    const filePath = path.resolve(UPLOAD_DIR, path.basename(prescription.filename));
    try {
      await fs.promises.unlink(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }

    const deletedPrescription = await Prescription.deleteById(req.params.id);
    if (!deletedPrescription) {
      res.status(404).json({ success: false, message: 'Prescription record not found.' });
      return;
    }

    try {
      await AuditLog.create({
        actorId: req.user?.id || 'admin',
        actorName: req.user?.fullName || 'Dr. Rajeev',
        action: 'DELETE_PRESCRIPTION',
        targetRecord: deletedPrescription._id,
        details: { patientName: deletedPrescription.patientName, originalName: deletedPrescription.originalName }
      });
    } catch (error) {
      console.error('Failed to audit prescription deletion:', error);
    }

    res.status(200).json({ success: true, message: 'Prescription deleted successfully.' });
  } catch (error: any) {
    console.error('deletePrescription error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete prescription.' });
  }
}

export async function getAllPrescriptions(req: AuthRequest, res: Response): Promise<void> {
  try {
    const list = await Prescription.find();
    res.status(200).json({ success: true, prescriptions: list });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to retrieve prescriptions.' });
  }
}