import mongoose from 'mongoose';

const emailLogSchema = new mongoose.Schema(
  {
    to: { type: String, required: true, lowercase: true, trim: true },
    recipientName: { type: String, default: '' },
    subject: { type: String, required: true },
    type: {
      type: String,
      enum: ['welcome_login', 'order_completed', 'test'],
      required: true,
    },
    orderNumber: { type: String, default: '' },
    status: {
      type: String,
      enum: ['sent', 'preview', 'failed'],
      default: 'preview',
    },
    provider: { type: String, default: 'ethereal' },
    messageId: { type: String, default: '' },
    previewUrl: { type: String, default: '' },
    html: { type: String, required: true },
    error: { type: String, default: '' },
  },
  { timestamps: true }
);

export const EmailLog = mongoose.model('EmailLog', emailLogSchema);
