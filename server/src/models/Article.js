import mongoose from 'mongoose';

const articleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    embedding: { type: [Number], required: true, select: false },
  },
  { timestamps: true }
);

export default mongoose.model('Article', articleSchema);
