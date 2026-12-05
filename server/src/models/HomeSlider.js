import mongoose from 'mongoose';

const homeSliderSchema = new mongoose.Schema({
  _id: { type: String, default: 'homepage' },
  movieIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Movie' }],
  style: { type: String, enum: ['fade','slideLeft','slideRight','zoomIn','zoomOut','blur','flip','coverflow','cube','cards','parallax','vertical'], default: 'fade' },
  intervalSeconds: { type: Number, min: 2, max: 30, default: 6 },
  durationSeconds: { type: Number, min: 0.2, max: 2, default: 0.6 },
  autoplay: { type: Boolean, default: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true, versionKey: false });

export default mongoose.model('HomeSlider', homeSliderSchema);
