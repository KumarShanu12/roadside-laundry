import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['Wash & Fold', 'Dry Cleaning', 'Iron & Press', 'Home & Bedding', 'Special Care'],
      required: true,
    },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    unit: { type: String, enum: ['kg', 'item', 'set'], default: 'item' },
    turnaroundHours: { type: Number, default: 48 },
    icon: { type: String, default: 'sparkles' },
    tag: { type: String, default: '' },
    popular: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Service = mongoose.model('Service', serviceSchema);
