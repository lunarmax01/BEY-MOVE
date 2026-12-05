import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  eventKey: { type: String, required: true, unique: true, maxlength: 160 },
  type: { type: String, enum: ['PREMIUM_RECEIPT','PREMIUM_APPROVED','PREMIUM_REJECTED','CLICK_PAYMENT','USER_REGISTERED','HOURLY_REPORT'], required: true },
  title: { type: String, required: true, maxlength: 140 },
  message: { type: String, required: true, maxlength: 600 },
  target: { type: String, required: true, maxlength: 500 },
  amount: { type: Number, default: 0 },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });
schema.index({ createdAt: -1 });
export default mongoose.models.AdminNotification || mongoose.model('AdminNotification', schema);
