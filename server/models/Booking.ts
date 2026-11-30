import { MongoBooking } from '../db/mongoModels.js';
import type { IBooking } from '../db/database.js';

export const Booking = {
  async find(filter: Partial<IBooking> = {}): Promise<IBooking[]> {
    return MongoBooking.find(filter).sort({ tokenNumber: 1 }).lean().exec() as Promise<IBooking[]>;
  },

  async findOne(filter: { _id?: string; patientId?: string; visitDate?: string; session?: IBooking['session']; queueStatus?: string; tokenNumber?: number }): Promise<IBooking | null> {
    return MongoBooking.findOne(filter as any).lean().exec() as Promise<IBooking | null>;
  },

  async findById(id: string): Promise<IBooking | null> {
    return MongoBooking.findById(id).lean().exec() as Promise<IBooking | null>;
  },

  async countDocuments(filter: Partial<IBooking> = {}): Promise<number> {
    return MongoBooking.countDocuments(filter).exec();
  },

  async create(data: Omit<IBooking, '_id' | 'createdAt' | 'updatedAt'>): Promise<IBooking> {
    const newBooking: IBooking = {
      _id: `bk_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const created = await MongoBooking.create(newBooking);
    return created.toObject();
  },

  async findOneAndUpdate(
    filter: { _id?: string; queueStatus?: string; visitDate?: string; tokenNumber?: number },
    update: Partial<IBooking> | { $set?: Partial<IBooking> },
    options: { new?: boolean } = { new: true }
  ): Promise<IBooking | null> {
    const updatePayload = (update as any).$set || update;
    const updated = await MongoBooking.findOneAndUpdate(
      filter as any,
      { $set: { ...updatePayload, updatedAt: new Date().toISOString() } },
      { new: options.new ?? true, runValidators: true }
    ).lean().exec();
    return updated as IBooking | null;
  },

  async updateById(id: string, updates: Partial<IBooking>): Promise<IBooking | null> {
    return this.findOneAndUpdate({ _id: id }, updates, { new: true });
  }
};
