import mongoose from 'mongoose';

export const LEAVE_TYPES = { casual: 12, sick: 8, earned: 15 }; // days per year
const userRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

// Dates are plain YYYY-MM-DD strings so time zones cannot shift a leave day.
const leaveSchema = new mongoose.Schema(
  {
    employee: { ...userRef, required: true, index: true },
    type: { type: String, enum: Object.keys(LEAVE_TYPES), required: true },
    startDate: { type: String, required: true },
    endDate: { type: String, required: true },
    days: { type: Number, required: true },
    reason: { type: String, required: true },
    state: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled'], default: 'pending' },
    decidedBy: userRef,
    decidedAt: Date,
    note: String,
  },
  { timestamps: true }
);

export default mongoose.model('Leave', leaveSchema);
