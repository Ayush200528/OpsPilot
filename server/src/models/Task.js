import mongoose from 'mongoose';

// submitted = the employee says it is finished and the manager has not yet decided.
export const TASK_STATES = ['todo', 'in_progress', 'submitted', 'done'];
const userRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    assignee: { ...userRef, required: true, index: true },
    assignedBy: { ...userRef, required: true },
    dueDate: { type: String, default: null }, // YYYY-MM-DD
    status: { type: String, enum: TASK_STATES, default: 'todo' },
    reviewedBy: userRef,
    reviewedAt: Date,
    reviewNote: String, // set when the manager sends the task back
  },
  { timestamps: true }
);

export default mongoose.model('Task', taskSchema);
