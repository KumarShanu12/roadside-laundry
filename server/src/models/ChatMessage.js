import mongoose from 'mongoose';

const chatMessageSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sender: { type: String, enum: ['user', 'bot'], required: true },
    text: { type: String, required: true },
    whatsappUrl: { type: String, default: '' },
    engine: { type: String, default: 'atlas-smart-engine' },
  },
  { timestamps: true }
);

export const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);
