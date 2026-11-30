import { MongoAuditLog } from '../db/mongoModels.js';
import type { IAuditLog } from '../db/database.js';

export const AuditLog = {
  async create(data: Omit<IAuditLog, '_id' | 'timestamp'>): Promise<IAuditLog> {
    const created = await MongoAuditLog.create({
      _id: `aud_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      ...data,
      timestamp: new Date().toISOString()
    });
    return created.toObject();
  },

  async find(limit = 50): Promise<IAuditLog[]> {
    return MongoAuditLog.find().sort({ timestamp: -1 }).limit(limit).lean().exec() as Promise<IAuditLog[]>;
  }
};
