import 'dotenv/config';
import mongoose from 'mongoose';

const uri = process.env.MONGO_URI;
if (!uri) throw new Error('MONGO_URI mavjud emas. Migratsiyani database backup olgandan keyin ishga tushiring.');
try {
  await mongoose.connect(uri);
  const collection = mongoose.connection.collection('users');
  const indexes = await collection.indexes();
  const existing = indexes.find(i => i.name === 'phone_1');
  // Upgrade the old unique phone index so Google-only users may have phone=null.
  if (existing && !existing.partialFilterExpression) {
    const nullCount = await collection.countDocuments({ phone: null });
    if (nullCount > 1) throw new Error('phone:null yozuvlari ko‘p. Migratsiya oldidan bazani tekshiring.');
    await collection.dropIndex('phone_1');
    console.log('Old phone_1 index removed.');
  }
  await collection.createIndex({ phone: 1 }, { unique: true, name: 'phone_1', partialFilterExpression: { phone: { $type: 'string' } } });
  await collection.createIndex({ googleSub: 1 }, { unique: true, name: 'googleSub_1', partialFilterExpression: { googleSub: { $type: 'string' } } });
  const legacy = await collection.updateMany({ emailVerified: { $exists: false } }, { $set: { emailVerified: true, sessionVersion: 0 } });
  console.log('BEY MOVI V4 migration finished. Legacy users:', legacy.modifiedCount);
} catch (error) { console.error(error); process.exitCode = 1; }
finally { await mongoose.disconnect(); }
