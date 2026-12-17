import mongoose from 'mongoose';

export const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
export const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
export const CATEGORIES = ['access', 'hardware', 'software', 'network', 'other'];

const userRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

const commentSchema = new mongoose.Schema(
  { author: { ...userRef, required: true }, body: { type: String, required: true } },
  { timestamps: true }
);

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    category: { type: String, enum: CATEGORIES, default: 'other' },
    requester: { ...userRef, required: true },
    assignee: { ...userRef, default: null },
    comments: [commentSchema],
    // Shown only to the requester, who gives it to the agent once the problem is fixed.
    resolutionCode: { type: String, select: false },
    codeAttempts: { type: Number, select: false },
    // Staff-only AI suggestion; a person decides whether to apply it.
    suggestion: {
      type: { category: String, priority: String, reason: String },
      select: false,
      default: undefined,
    },
  },
  { timestamps: true }
);

ticketSchema.index({ requester: 1, createdAt: -1 });
ticketSchema.index({ status: 1, priority: 1 });

export default mongoose.model('Ticket', ticketSchema);
