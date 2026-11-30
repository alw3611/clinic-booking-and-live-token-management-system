import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoAuditLog, MongoBooking, MongoPrescription, MongoTokenCounter, MongoUser } from './mongoModels.js';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'clinic_store.json');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'prescriptions');

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

export interface IUser {
  _id: string;
  fullName: string;
  email: string;
  residentialAddress: string;
  username: string;
  password: string; // bcrypt hash
  role: 'patient' | 'admin';
  createdAt: string;
}

export interface IBooking {
  _id: string;
  patientId: string;
  patientName: string;
  patientContact?: string;
  patientAddress?: string;
  visitDate: string; // YYYY-MM-DD
  session: BookingSession;
  tokenNumber: number;
  bookingSource: 'online' | 'walkin';
  queueStatus: 'WAITING' | 'SERVING' | 'ABSENT' | 'COMPLETED' | 'CANCELLED';
  manualFeeStatus: {
    amount: number;
    status: 'due' | 'collected';
    method: string;
  };
  calledAt?: string;
  completedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BookingSession = 'morning' | 'afternoon' | 'evening';

export interface IPrescription {
  _id: string;
  patientId: string;
  patientName: string;
  bookingId?: string;
  tokenNumber?: number;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  notes?: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface IAuditLog {
  _id: string;
  actorId: string;
  actorName: string;
  action: string;
  targetRecord: string;
  details?: any;
  timestamp: string;
}

export interface IDatabaseState {
  users: IUser[];
  bookings: IBooking[];
  prescriptions: IPrescription[];
  auditLogs: IAuditLog[];
}

function getTodayString(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidAppointmentDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month - 1 || parsed.getDate() !== day) return false;
  return date >= getTodayString() && parsed.getDay() !== 0;
}

// Generate realistic initial seed if store is empty
function createInitialState(): IDatabaseState {
  const today = getTodayString();
  const adminPasswordHash = bcrypt.hashSync('clinic123', 10);
  const patientPasswordHash = bcrypt.hashSync('patient123', 10);

  const adminUser: IUser = {
    _id: 'usr_admin_rajeev',
    fullName: 'Dr. Rajeev Sharma (MBBS, MD Dermatology)',
    email: 'dr.rajeev@skinclinic.com',
    residentialAddress: 'Suite 401, MedCenter Avenue, New Delhi',
    username: 'doctor_rajeev',
    password: adminPasswordHash,
    role: 'admin',
    createdAt: new Date().toISOString()
  };

  const patient1: IUser = {
    _id: 'usr_pat_rohit',
    fullName: 'Rohit Kumar',
    email: 'rohit.kumar@example.com',
    residentialAddress: 'B-14, Green Park Extension, New Delhi',
    username: 'rohit_kumar',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const patient2: IUser = {
    _id: 'usr_pat_emma',
    fullName: 'Emma Wilson',
    email: 'emma.wilson@example.com',
    residentialAddress: 'Flat 12A, Orchid Residency, South Extension',
    username: 'emma_wilson',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const patient3: IUser = {
    _id: 'usr_pat_james',
    fullName: 'James Hartley',
    email: 'james.h@example.com',
    residentialAddress: '42 Ring Road, Defence Colony',
    username: 'james_hartley',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const patient4: IUser = {
    _id: 'usr_pat_aisha',
    fullName: 'Aisha Mohammed',
    email: 'aisha.m@example.com',
    residentialAddress: 'House 8, Nizamuddin East',
    username: 'aisha_m',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const patient5: IUser = {
    _id: 'usr_pat_david',
    fullName: 'David Kowalski',
    email: 'david.k@example.com',
    residentialAddress: '77 Sector 15, Saket',
    username: 'david_k',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const patient6: IUser = {
    _id: 'usr_pat_sophie',
    fullName: 'Sophie Laurent',
    email: 'sophie.l@example.com',
    residentialAddress: '31 Hauz Khas Village',
    username: 'sophie_l',
    password: patientPasswordHash,
    role: 'patient',
    createdAt: new Date().toISOString()
  };

  const initialBookings: IBooking[] = [
    {
      _id: 'bk_1',
      patientId: patient2._id,
      patientName: patient2.fullName,
      patientContact: '+91 98112 34567',
      patientAddress: patient2.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 14,
      bookingSource: 'online',
      queueStatus: 'SERVING',
      manualFeeStatus: { amount: 500, status: 'collected', method: 'Cash' },
      calledAt: new Date(Date.now() - 15 * 60000).toISOString(),
      createdAt: new Date(Date.now() - 120 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 60000).toISOString()
    },
    {
      _id: 'bk_2',
      patientId: patient3._id,
      patientName: patient3.fullName,
      patientContact: '+91 98223 45678',
      patientAddress: patient3.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 15,
      bookingSource: 'online',
      queueStatus: 'WAITING',
      manualFeeStatus: { amount: 500, status: 'due', method: 'Pending' },
      createdAt: new Date(Date.now() - 110 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 110 * 60000).toISOString()
    },
    {
      _id: 'bk_3',
      patientId: patient4._id,
      patientName: patient4.fullName,
      patientContact: '+91 98334 56789',
      patientAddress: patient4.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 16,
      bookingSource: 'walkin',
      queueStatus: 'WAITING',
      manualFeeStatus: { amount: 500, status: 'collected', method: 'Cash' },
      createdAt: new Date(Date.now() - 90 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 90 * 60000).toISOString()
    },
    {
      _id: 'bk_4',
      patientId: patient5._id,
      patientName: patient5.fullName,
      patientContact: '+91 98445 67890',
      patientAddress: patient5.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 17,
      bookingSource: 'online',
      queueStatus: 'WAITING',
      manualFeeStatus: { amount: 500, status: 'due', method: 'Pending' },
      createdAt: new Date(Date.now() - 80 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 80 * 60000).toISOString()
    },
    {
      _id: 'bk_5',
      patientId: patient1._id,
      patientName: patient1.fullName,
      patientContact: '+91 98990 12345',
      patientAddress: patient1.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 18,
      bookingSource: 'online',
      queueStatus: 'WAITING',
      manualFeeStatus: { amount: 500, status: 'due', method: 'Pending' },
      createdAt: new Date(Date.now() - 60 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 60 * 60000).toISOString()
    },
    {
      _id: 'bk_6',
      patientId: patient6._id,
      patientName: patient6.fullName,
      patientContact: '+91 98556 78901',
      patientAddress: patient6.residentialAddress,
      visitDate: today,
      session: 'morning',
      tokenNumber: 19,
      bookingSource: 'walkin',
      queueStatus: 'WAITING',
      manualFeeStatus: { amount: 500, status: 'collected', method: 'Cash' },
      createdAt: new Date(Date.now() - 40 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 40 * 60000).toISOString()
    },
    {
      _id: 'bk_7',
      patientId: 'usr_pat_charlotte',
      patientName: 'Charlotte Moore',
      patientContact: '+91 98667 89012',
      visitDate: today,
      session: 'morning',
      tokenNumber: 12,
      bookingSource: 'online',
      queueStatus: 'ABSENT',
      manualFeeStatus: { amount: 500, status: 'due', method: 'Pending' },
      createdAt: new Date(Date.now() - 150 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 30 * 60000).toISOString()
    },
    {
      _id: 'bk_8',
      patientId: 'usr_pat_leslie',
      patientName: 'Leslie Alexander',
      patientContact: '+91 98778 90123',
      visitDate: today,
      session: 'morning',
      tokenNumber: 13,
      bookingSource: 'online',
      queueStatus: 'COMPLETED',
      manualFeeStatus: { amount: 500, status: 'collected', method: 'Cash' },
      calledAt: new Date(Date.now() - 45 * 60000).toISOString(),
      completedAt: new Date(Date.now() - 15 * 60000).toISOString(),
      createdAt: new Date(Date.now() - 160 * 60000).toISOString(),
      updatedAt: new Date(Date.now() - 15 * 60000).toISOString()
    }
  ];

  // Create sample dummy prescription file for demo
  const samplePdfPath = path.resolve(UPLOAD_DIR, 'sample_rx_rohit.txt');
  if (!fs.existsSync(samplePdfPath)) {
    fs.writeFileSync(samplePdfPath, `DR. RAJEEV'S SKIN CLINIC
Date: ${today}
Patient: Rohit Kumar (Token #18)
Rx:
1. Tab Cetirizine 10mg - 1 OD x 5 days
2. Clindamycin Phosphate Gel 1% - Apply BD on acne lesions
3. Sunscreen Gel SPF 50+ - Daily morning application
Advice: Hydrate well, avoid direct sun exposure. Follow-up after 2 weeks.
Dr. Rajeev Sharma (MD Dermatology)`);
  }

  const initialPrescriptions: IPrescription[] = [
    {
      _id: 'rx_1',
      patientId: patient1._id,
      patientName: patient1.fullName,
      bookingId: 'bk_5',
      tokenNumber: 18,
      filename: 'sample_rx_rohit.txt',
      originalName: 'Rx_Rohit_Skin_Treatment.txt',
      mimeType: 'text/plain',
      size: 320,
      notes: 'Acne vulgaris topical regimen and sunscreen instruction',
      uploadedBy: adminUser.fullName,
      uploadedAt: new Date(Date.now() - 30 * 60000).toISOString()
    }
  ];

  const initialAudit: IAuditLog[] = [
    {
      _id: 'aud_1',
      actorId: adminUser._id,
      actorName: adminUser.fullName,
      action: 'QUEUE_INITIALIZE',
      targetRecord: today,
      details: { totalSeeded: 8 },
      timestamp: new Date().toISOString()
    }
  ];

  return {
    users: [adminUser, patient1, patient2, patient3, patient4, patient5, patient6],
    bookings: initialBookings,
    prescriptions: initialPrescriptions,
    auditLogs: initialAudit
  };
}

function loadLegacyState(): IDatabaseState {
  if (!fs.existsSync(DB_FILE)) return createInitialState();
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as IDatabaseState;
  } catch (error) {
    throw new Error(`Unable to import existing clinic data from ${DB_FILE}: ${String(error)}`);
  }
}

export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Add your MongoDB connection string to the .env file.');
  }

await mongoose.connect(uri, { 
  serverSelectionTimeoutMS: 10000,
  family: 4 
});
  await Promise.all([
    MongoUser.init(),
    MongoBooking.init(),
    MongoPrescription.init(),
    MongoAuditLog.init(),
    MongoTokenCounter.init()
  ]);

  const legacyState = loadLegacyState();
  if (await MongoUser.countDocuments() === 0 && legacyState.users.length) {
    await MongoUser.insertMany(legacyState.users);
  }
  if (await MongoBooking.countDocuments() === 0 && legacyState.bookings.length) {
    await MongoBooking.insertMany(legacyState.bookings);
  }
  if (await MongoPrescription.countDocuments() === 0 && legacyState.prescriptions.length) {
    await MongoPrescription.insertMany(legacyState.prescriptions);
  }
  if (await MongoAuditLog.countDocuments() === 0 && legacyState.auditLogs.length) {
    await MongoAuditLog.insertMany(legacyState.auditLogs);
  }

  await MongoBooking.updateMany({ session: { $exists: false } }, { $set: { session: 'morning' } });
  try {
    await MongoBooking.collection.dropIndex('visitDate_1_tokenNumber_1');
  } catch (error: any) {
    if (error?.codeName !== 'IndexNotFound' && error?.code !== 27) throw error;
  }

  const tokenMaxima = await MongoBooking.aggregate([
    { $group: { _id: { visitDate: '$visitDate', session: '$session' }, value: { $max: '$tokenNumber' } } }
  ]).exec() as Array<{ _id: { visitDate: string; session: BookingSession }; value: number }>;
  for (const { _id, value } of tokenMaxima) {
    const counterId = `${_id.visitDate}_${_id.session}`;
    await MongoTokenCounter.updateOne(
      { _id: counterId },
      { $setOnInsert: { visitDate: _id.visitDate, session: _id.session }, $max: { value } },
      { upsert: true }
    );
  }

  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

async function allocateNextToken(visitDate: string, session: BookingSession): Promise<number> {
  const counterId = `${visitDate}_${session}`;
  try {
    await MongoTokenCounter.updateOne(
      { _id: counterId },
      { $setOnInsert: { value: 0, visitDate, session } },
      { upsert: true }
    );
  } catch (error: any) {
    if (error?.code !== 11000) throw error;
  }

  const counter = await MongoTokenCounter.findByIdAndUpdate(
    counterId,
    { $inc: { value: 1 } },
    { new: true }
  ).lean().exec();
  if (!counter) throw new Error(`Unable to allocate a token for ${visitDate} (${session}).`);
  return counter.value;
}

export const clinicDb = { allocateNextToken };
export { UPLOAD_DIR, getTodayString };
