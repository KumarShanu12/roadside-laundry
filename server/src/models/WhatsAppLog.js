import mongoose from 'mongoose';

const whatsappLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    recipientName: { type: String, default: '' },
    phone: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ['saturday_reminder', 'manual_blast'], default: 'saturday_reminder' },
    status: { type: String, enum: ['sent', 'queued', 'failed'], default: 'queued' },
    provider: { type: String, default: 'wa-link-queue' },
    waLink: { type: String, default: '' },
    error: { type: String, default: '' },
  },
  { timestamps: true }
);

export const WhatsAppLog = mongoose.model('WhatsAppLog', whatsappLogSchema);
