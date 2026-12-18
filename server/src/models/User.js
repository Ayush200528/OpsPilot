import mongoose from 'mongoose';

// agent = IT support member. Only an it_manager assigns tickets, and only to agents.
export const ROLES = ['requester', 'agent', 'it_manager', 'admin'];
export const STAFF = ['agent', 'it_manager', 'admin'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'requester' },
    department: { type: String, trim: true, default: '' },
    designation: { type: String, trim: true, default: '' },
    manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
