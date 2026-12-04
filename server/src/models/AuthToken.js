import mongoose from 'mongoose';
const AuthTokenSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true },
  kind: { type: String, enum: ['VERIFY_EMAIL', 'RESET_PASSWORD', 'ADMIN_EMAIL_CHANGE'], required: true },
  expiresAt: { type: Date, required: true },
  pendingEmail: { type: String, default: null },
}, { timestamps: true });
AuthTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export default mongoose.models.AuthToken || mongoose.model('AuthToken', AuthTokenSchema);
