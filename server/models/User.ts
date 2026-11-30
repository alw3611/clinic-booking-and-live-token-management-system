import { MongoUser } from '../db/mongoModels.js';
import type { IUser } from '../db/database.js';

export const User = {
  async findOne(filter: { username?: string; email?: string; _id?: string }): Promise<IUser | null> {
    const user = await MongoUser.findOne(filter).select('+password').exec();
    return user?.toObject() ?? null;
  },

  async findById(id: string): Promise<IUser | null> {
    const user = await MongoUser.findById(id).exec();
    return user?.toObject() ?? null;
  },

  async create(data: Omit<IUser, '_id' | 'createdAt'>): Promise<IUser> {
    const newUser: IUser = {
      _id: `usr_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      ...data,
      createdAt: new Date().toISOString()
    };
    const created = await MongoUser.create(newUser);
    return created.toObject();
  },

  async find(filter: Partial<IUser> = {}): Promise<IUser[]> {
    return MongoUser.find(filter).select('-password').lean().exec() as Promise<IUser[]>;
  }
};
