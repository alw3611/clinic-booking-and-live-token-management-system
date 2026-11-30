import { MongoPrescription } from '../db/mongoModels.js';
import type { IPrescription } from '../db/database.js';

export const Prescription = {
  async find(filter: { patientId?: string; bookingId?: string } = {}): Promise<IPrescription[]> {
    return MongoPrescription.find(filter).sort({ uploadedAt: -1 }).lean().exec() as Promise<IPrescription[]>;
  },

  async findById(id: string): Promise<IPrescription | null> {
    return MongoPrescription.findById(id).lean().exec() as Promise<IPrescription | null>;
  },

  async deleteById(id: string): Promise<IPrescription | null> {
    return MongoPrescription.findByIdAndDelete(id).lean().exec() as Promise<IPrescription | null>;
  },

  async create(data: Omit<IPrescription, '_id' | 'uploadedAt'>): Promise<IPrescription> {
    const newRx: IPrescription = {
      _id: `rx_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      ...data,
      uploadedAt: new Date().toISOString()
    };
    const created = await MongoPrescription.create(newRx);
    return created.toObject();
  }
};
