import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  movie: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', default: null },
  kind: { type: String, enum: ['MOVIE','DOWNLOAD','PREMIUM'], required: true },
  quality: { type: String, default: '' },
  planCode: { type: String, default: '' }, planDays: { type: Number, default: 0 },
  title: { type: String, required: true }, amount: { type: Number, required: true, min: 1 },
  status: { type: String, enum: ['PENDING','PREPARED','PAID','CANCELLED'], default: 'PENDING', index: true },
  prepareId: { type: Number, unique: true, sparse: true }, clickTransId: { type: String, default: '' },
  paidAt: Date,
}, { timestamps: true });
schema.index({ user: 1, createdAt: -1 });
export default mongoose.models.StoreOrder || mongoose.model('StoreOrder', schema);
