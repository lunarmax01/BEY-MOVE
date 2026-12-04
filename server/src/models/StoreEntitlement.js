import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  movie: { type: mongoose.Schema.Types.ObjectId, ref: 'Movie', required: true },
  kind: { type: String, enum: ['MOVIE','DOWNLOAD'], required: true },
  quality: { type: String, default: '' },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'StoreOrder', required: true },
}, { timestamps: true });
schema.index({ user: 1, movie: 1, kind: 1, quality: 1 }, { unique: true });
export default mongoose.models.StoreEntitlement || mongoose.model('StoreEntitlement', schema);
