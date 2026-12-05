import AdminNotification from '../models/AdminNotification.js';
import StoreOrder from '../models/StoreOrder.js';
import PremiumOrder from '../models/PremiumOrder.js';
import User from '../models/User.js';

// Notification failures must NEVER invalidate an already completed payment or account registration.
export async function publishAdminNotification(data) {
  try {
    const key = String(data.eventKey || '');
    if (!key || key.length > 160) return;
    await AdminNotification.updateOne({ eventKey: key }, { $setOnInsert: {
      eventKey: key,
      type: data.type,
      title: String(data.title || '').slice(0, 140),
      message: String(data.message || '').slice(0, 600),
      target: String(data.target || '/admin').slice(0, 500),
      amount: Number(data.amount) || 0,
      metadata: data.metadata || {},
    } }, { upsert: true });
  } catch (error) {
    console.error('Admin notification:', error.message);
  }
}

export async function publishHourlyReport(endingAt = new Date()) {
  const end = new Date(endingAt);
  end.setUTCMinutes(0, 0, 0);
  const start = new Date(end.getTime() - 3600000);
  const key = `HOURLY_REPORT:${start.toISOString()}`;
  try {
    if (await AdminNotification.exists({ eventKey: key })) return;
    const [store, manual, registrations] = await Promise.all([
      StoreOrder.aggregate([
        { $match: { status: 'PAID', paidAt: { $gte: start, $lt: end } } },
        { $group: { _id: '$kind', amount: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      PremiumOrder.aggregate([
        { $match: { status: 'APPROVED', reviewedAt: { $gte: start, $lt: end } } },
        { $group: { _id: null, amount: { $sum: '$plan.price' }, count: { $sum: 1 } } },
      ]),
      User.countDocuments({ createdAt: { $gte: start, $lt: end } }),
    ]);
    const clickSum = store.reduce((sum, s) => sum + s.amount, 0);
    const manualSum = manual[0]?.amount || 0;
    const kinds = Object.fromEntries(store.map(s => [s._id, { amount: s.amount, count: s.count }]));
    await publishAdminNotification({
      eventKey: key, type: 'HOURLY_REPORT', title: 'Soatlik tushum hisoboti',
      message: `${start.toLocaleString('uz-UZ', {timeZone:'Asia/Tashkent'})} — CLICK: ${clickSum.toLocaleString('uz-UZ')} so‘m; qo‘lda tasdiqlangan cheklar: ${manualSum.toLocaleString('uz-UZ')} so‘m; yangi foydalanuvchilar: ${registrations}.`,
      target: '/admin?tool=store', amount: clickSum + manualSum,
      metadata: { start, end, clickSum, manualSum, registrations, kinds, manualOrders: manual[0]?.count || 0 },
    });
  } catch (error) {
    console.error('Hourly report error:', error.message);
  }
}

// A timer is only a trigger. eventKey+MongoDB unique index prevents duplicate hourly reports
// when multiple node processes/restarts run the same hour.
export function startAdminReportScheduler() {
  async function tick() { await publishHourlyReport(); }
  tick();
  const timer = setInterval(tick, 60_000);
  timer.unref?.();
  return () => clearInterval(timer);
}
