import mongoose from 'mongoose';

export const TASK_STATES = ['todo', 'in_progress', 'done'];
const userRef = { type: mongoose.Schema.Types.ObjectId, ref: 'User' };

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    assignee: { ...userRef, required: true, index: true },
    assignedBy: { ...userRef, required: true },
    dueDate: { type: String, default: null }, // YYYY-MM-DD
    status: { type: String, enum: TASK_STATES, default: 'todo' },
  },
  { timestamps: true }
);

export default mongoose.model('Task', taskSchema);
