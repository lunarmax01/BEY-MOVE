import StoreEntitlement from '../models/StoreEntitlement.js';
export function isPremium(user) { return !!user?.premiumUntil && new Date(user.premiumUntil) > new Date(); }
export function accessType(movie) { return movie?.accessType === 'PURCHASE' ? 'PURCHASE' : movie?.accessType === 'PREMIUM' || movie?.premium ? 'PREMIUM' : 'FREE'; }
export async function canPlay(movie, user) {
  if (!user) return false;
  const type = accessType(movie);
  if (type === 'FREE') return true;
  if (type === 'PREMIUM') return isPremium(user);
  return !!await StoreEntitlement.exists({ user: user._id, movie: movie._id, kind: 'MOVIE', quality: '' });
}
export async function canDownload(movie, user, quality) {
  if (!user) return false;
  const choice = movie.downloadOptions?.find(v => v.quality === quality);
  if (!choice) return false;
  if (!await canPlay(movie, user)) return false;
  if (choice.price === 0) return true;
  return !!await StoreEntitlement.exists({ user: user._id, movie: movie._id, kind: 'DOWNLOAD', quality });
}
