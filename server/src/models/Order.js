import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema(
  {
    serviceId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, required: true },
    price: { type: Number, required: true },
    unit: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    subtotal: { type: Number, required: true },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, default: '' },
    userEmail: { type: String, default: '' },
    items: { type: [orderItemSchema], required: true },
    pickupAddress: {
      label: String,
      street: { type: String, required: true },
      city: { type: String, required: true },
      zip: { type: String, required: true },
      instructions: { type: String, default: '' },
    },
    pickupDate: { type: String, required: true },
    pickupSlot: { type: String, required: true },
    deliveryDate: { type: String, required: true },
    deliverySlot: { type: String, default: '4:00 PM - 7:00 PM' },
    express: { type: Boolean, default: false },
    addons: {
      ecoDetergent: { type: Boolean, default: false },
      stainTreatment: { type: Boolean, default: false },
      hangerDelivery: { type: Boolean, default: false },
    },
    notes: { type: String, default: '' },
    promoCode: { type: String, default: '' },
    subtotal: { type: Number, required: true },
    expressFee: { type: Number, default: 0 },
    addonFee: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, required: true },
    status: {
      type: String,
      enum: [
        'placed',
        'picked_up',
        'washing',
        'drying_folding',
        'quality_check',
        'out_for_delivery',
        'delivered',
        'cancelled',
      ],
      default: 'placed',
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    paymentMethod: { type: String, enum: ['Card', 'UPI', 'Cash on Delivery'], default: 'Card' },
    paymentStatus: { type: String, enum: ['pending', 'paid', 'refunded'], default: 'pending' },
    paymentRef: { type: String, default: '' },
    paymentProvider: { type: String, default: '' },
    assignedDriver: { type: String, default: 'Unassigned' },
    rewardPointsEarned: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Order = mongoose.model('Order', orderSchema);
