import mongoose, { Schema } from 'mongoose';
import type { IAuditLog, IBooking, IPrescription, IUser } from './database.js';

const userSchema = new Schema<IUser>({
  _id: { type: String, required: true },
  fullName: { type: String, required: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  residentialAddress: { type: String, required: true },
  username: { type: String, required: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['patient', 'admin'], required: true },
  createdAt: { type: String, required: true }
}, { versionKey: false, collection: 'users' });
userSchema.index({ username: 1 }, { unique: true });
userSchema.index({ email: 1 }, { unique: true });

const bookingSchema = new Schema<IBooking>({
  _id: { type: String, required: true },
  patientId: { type: String, required: true },
  patientName: { type: String, required: true },
  patientContact: String,
  patientAddress: String,
  visitDate: { type: String, required: true },
  session: { type: String, enum: ['morning', 'afternoon', 'evening'], required: true },
  tokenNumber: { type: Number, required: true },
  bookingSource: { type: String, enum: ['online', 'walkin'], required: true },
  queueStatus: {
    type: String,
    enum: ['WAITING', 'SERVING', 'ABSENT', 'COMPLETED', 'CANCELLED'],
    required: true
  },
  manualFeeStatus: {
    amount: { type: Number, required: true },
    status: { type: String, enum: ['due', 'collected'], required: true },
    method: { type: String, required: true }
  },
  calledAt: String,
  completedAt: String,
  notes: String,
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true }
}, { versionKey: false, collection: 'bookings' });
bookingSchema.index({ visitDate: 1, session: 1, tokenNumber: 1 }, { unique: true });
bookingSchema.index({ patientId: 1, visitDate: 1 });

const prescriptionSchema = new Schema<IPrescription>({
  _id: { type: String, required: true },
  patientId: { type: String, required: true },
  patientName: { type: String, required: true },
  bookingId: String,
  tokenNumber: Number,
  filename: { type: String, required: true },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  notes: String,
  uploadedBy: { type: String, required: true },
  uploadedAt: { type: String, required: true }
}, { versionKey: false, collection: 'prescriptions' });
prescriptionSchema.index({ patientId: 1, uploadedAt: -1 });

const auditLogSchema = new Schema<IAuditLog>({
  _id: { type: String, required: true },
  actorId: { type: String, required: true },
  actorName: { type: String, required: true },
  action: { type: String, required: true },
  targetRecord: { type: String, required: true },
  details: Schema.Types.Mixed,
  timestamp: { type: String, required: true }
}, { versionKey: false, collection: 'audit_logs' });
auditLogSchema.index({ timestamp: -1 });

const tokenCounterSchema = new Schema({
  _id: { type: String, required: true },
  visitDate: { type: String, required: true },
  session: { type: String, enum: ['morning', 'afternoon', 'evening'], required: true },
  value: { type: Number, required: true, default: 0 }
}, { versionKey: false, collection: 'token_counters' });

export const MongoUser = mongoose.models.ClinicUser || mongoose.model<IUser>('ClinicUser', userSchema);
export const MongoBooking = mongoose.models.ClinicBooking || mongoose.model<IBooking>('ClinicBooking', bookingSchema);
export const MongoPrescription = mongoose.models.ClinicPrescription || mongoose.model<IPrescription>('ClinicPrescription', prescriptionSchema);
export const MongoAuditLog = mongoose.models.ClinicAuditLog || mongoose.model<IAuditLog>('ClinicAuditLog', auditLogSchema);
export const MongoTokenCounter = mongoose.models.ClinicTokenCounter || mongoose.model('ClinicTokenCounter', tokenCounterSchema);