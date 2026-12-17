import mongoose from 'mongoose';

const userRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

// A change proposed by AI. It does nothing until a person approves it.
const actionSchema = new mongoose.Schema(
  {
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    field: { type: String, enum: ['priority', 'status', 'assignee'], required: true },
    from: { type: String, default: null },
    to: { type: String, required: true },
    display: { type: String, required: true },
    reason: { type: String, required: true },
    state: { type: String, enum: ['pending', 'approved', 'rejected', 'stale', 'replaced'], default: 'pending' },
    requestedBy: { ...userRef, required: true },
    decidedBy: userRef,
    decidedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Action', actionSchema);
