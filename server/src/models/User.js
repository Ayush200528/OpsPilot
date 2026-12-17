import mongoose from 'mongoose';

export const ROLES = ['requester', 'agent', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'requester' },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
