import { Schema, model, models } from 'mongoose';

export type UserRole = 'buyer' | 'seller';

const userSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['buyer', 'seller'], required: true }
  },
  { timestamps: true }
);

export const User = models.User || model('User', userSchema);
