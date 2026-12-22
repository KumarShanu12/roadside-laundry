import mongoose from 'mongoose';

const addressSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    zip: { type: String, required: true, trim: true },
    instructions: { type: String, default: '' },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: {
      type: String,
      required: function () {
        return this.authProvider === 'local';
      },
      minlength: 6,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google', 'facebook', 'instagram'],
      default: 'local',
    },
    providerId: { type: String, default: '' },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    phone: { type: String, default: '' },
    avatarColor: { type: String, default: '#0E7490' },
    addresses: { type: [addressSchema], default: [] },
    preferences: {
      detergent: {
        type: String,
        enum: ['Fresh Ocean', 'Hypoallergenic', 'Lavender Breeze', 'Unscented'],
        default: 'Fresh Ocean',
      },
      starch: { type: String, enum: ['None', 'Light', 'Medium', 'Heavy'], default: 'Light' },
      foldStyle: { type: String, enum: ['Standard', 'KonMari', 'Hangers'], default: 'Standard' },
    },
    rewardPoints: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
