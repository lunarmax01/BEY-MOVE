import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Movie from '../models/Movie.js';
import User from '../models/User.js';
import StoreOrder from '../models/StoreOrder.js';
import {publishAdminNotification} from '../services/adminNotifications.js';
import StoreEntitlement from '../models/StoreEntitlement.js';
import PaymentSettings from '../models/PaymentSettings.js';
import { requireAuth, requireAdmin, isAdult } from '../middleware/auth.js';
import { accessType, canPlay, canDownload } from '../services/storeAccess.js';
const router = Router();
const QUALITIES = new Set(['144p','240p','360p','480p','720p','1080p','4K']);
const configured = () => Boolean(process.env.CLICK_SERVICE_ID && process.env.CLICK_MERCHANT_ID && process.env.CLICK_SECRET_KEY);
const positive = n => Number.isSafeInteger(n) && n > 0 && n <= 1000000000;
const response = (body, code, extra = {}) => ({ click_trans_id: body.click_trans_id, merchant_trans_id: body.merchant_trans_id, error: code, error_note: ({0:'Success','-1':'SIGN CHECK FAILED','-2':'Incorrect parameter amount','-3':'Action not found','-4':'Already paid','-5':'User does not exist','-6':'Transaction does not exist','-7':'Failed to update user','-8':'Error in request from Click','-9':'Transaction cancelled'})[code], ...extra });
router.get('/configuration', (_req,res) => res.json({ clickAvailable: configured() }));
router.get('/movies/:id', async (req,res,next) => { try {
  const movie = await Movie.findById(req.params.id).select('-videoPath -episodes.videoPath -downloadOptions.videoPath');
  if (!movie?.published) return res.sendStatus(404);
  let user = null;
  if (req.session?.userId) user = await User.findOne({ _id: req.session.userId, status: 'ACTIVE' });
  if (movie.ageRestricted && (!user || !isAdult(user))) return res.sendStatus(403);
  const playable = await canPlay(movie,user);
  const options = await Promise.all((movie.downloadOptions || []).map(async option => ({quality:option.quality,price:option.price,owned:await canDownload(movie,user,option.quality)})));
  res.json({ accessType:accessType(movie),purchasePrice:movie.purchasePrice,canPlay:playable,downloads:options });
} catch(e) { next(e); }});
router.post('/checkout', requireAuth, async (req,res,next) => { try {
  if (!configured()) return res.status(503).json({error:'CLICK hali merchant bilan sozlanmagan'});
  const { kind, movieId, quality, planCode } = req.body || {};
  let amount, title, movie = null, planDays = 0;
  if (kind === 'PREMIUM') {
    const settings = await PaymentSettings.findOne({key:'primary'});
    const plan = settings?.plans?.find(p=>p.code===planCode);
    if (!plan || !positive(plan.price) || !positive(plan.days)) return res.status(400).json({error:'Premium tarifi mavjud emas'});
    amount = plan.price; planDays = plan.days; title = 'Premium — '+plan.label;
  } else {
    if (!mongoose.isValidObjectId(movieId)) return res.status(400).json({error:'Kino ID xato'});
    movie = await Movie.findById(movieId).select('+downloadOptions.videoPath');
    if (!movie?.published || (movie.ageRestricted && !isAdult(req.user))) return res.sendStatus(404);
    if (kind === 'MOVIE') {
      if (accessType(movie)!=='PURCHASE') return res.status(400).json({error:'Bu kino alohida sotilmaydi'});
      if (await canPlay(movie,req.user)) return res.status(409).json({error:'Kino allaqachon sotib olingan'});
      amount = movie.purchasePrice; title = 'Kino: '+movie.title;
    } else if (kind === 'DOWNLOAD') {
      if (!QUALITIES.has(quality)) return res.status(400).json({error:'Sifat noto‘g‘ri'});
      if (!await canPlay(movie,req.user)) return res.status(403).json({error:'Avval kinoni tomosha qilish huquqini oling'});
      const option = movie.downloadOptions.find(o=>o.quality===quality);
      if (!option || !option.videoPath) return res.status(404).json({error:'Bu sifat yuklanmagan'});
      if (await canDownload(movie,req.user,quality)) return res.status(409).json({error:'Yuklab olish huquqi mavjud'});
      amount = option.price; title = movie.title + ' — ' + quality + ' yuklab olish';
    } else return res.status(400).json({error:'Xarid turi xato'});
  }
  if (!positive(amount)) return res.status(400).json({error:'Narx to‘g‘ri belgilanmagan'});
  const order = await StoreOrder.create({user:req.user._id,movie:movie?._id||null,kind,quality:kind==='DOWNLOAD'?quality:'',planCode:kind==='PREMIUM'?planCode:'',planDays,title,amount});
  const url=new URL('https://my.click.uz/services/pay');
  url.searchParams.set('service_id',process.env.CLICK_SERVICE_ID);
  url.searchParams.set('merchant_id',process.env.CLICK_MERCHANT_ID);
  url.searchParams.set('amount',amount.toFixed(2));
  url.searchParams.set('transaction_param',String(order._id));
  url.searchParams.set('return_url',(process.env.CLIENT_URL || 'http://localhost:5173') + (movie ? '/movie/'+movie.slug : '/profile'));
  res.status(201).json({orderId:order._id,paymentUrl:url.href,status:order.status});
} catch(e) { next(e); }});
router.get('/mine',requireAuth,async(req,res,next)=>{try {
  const [orders,entitlements]=await Promise.all([
    StoreOrder.find({user:req.user._id}).sort({createdAt:-1}).limit(100).select('-clickTransId').lean(),
    StoreEntitlement.find({user:req.user._id,kind:'MOVIE'}).populate('movie','title slug poster year').lean(),
  ]);
  res.json({orders, purchasedMovies:entitlements.filter(e=>e.movie).map(e=>e.movie)});
} catch(e){next(e)}});
router.get('/orders/:id',requireAuth,async(req,res,next)=>{try {const o=await StoreOrder.findOne({_id:req.params.id,user:req.user._id}).select('status kind title amount paidAt');if(!o)return res.sendStatus(404);res.json({order:o})}catch(e){next(e)}});
// CLICK Shop API: never trust redirect URLs for payment confirmation.
router.post('/click/prepare', async(req,res,next)=>{ try {
  const b=req.body||{};
  if (!configured()) return res.json(response(b,-8));
  if (String(b.service_id)!==String(process.env.CLICK_SERVICE_ID) || String(b.action)!=='0') return res.json(response(b,-3));
  if (!verifySign(b,false)) return res.json(response(b,-1));
  if (!mongoose.isValidObjectId(b.merchant_trans_id)) return res.json(response(b,-5));
  const order=await StoreOrder.findById(b.merchant_trans_id);
  if (!order) return res.json(response(b,-5));
  if (Number(b.amount)!==order.amount) return res.json(response(b,-2));
  if (order.status==='PAID') return res.json(response(b,-4));
  if (order.status==='CANCELLED') return res.json(response(b,-9));
  const id=order.prepareId||crypto.randomInt(100000000,999999999);
  const claimed=await StoreOrder.findOneAndUpdate({_id:order._id,status:{$in:['PENDING','PREPARED']},$or:[{clickTransId:''},{clickTransId:String(b.click_trans_id)}]},{$set:{status:'PREPARED',prepareId:id,clickTransId:String(b.click_trans_id)}},{new:true});
  if (!claimed) return res.json(response(b,-8));
  res.json(response(b,0,{merchant_prepare_id:claimed.prepareId}));
} catch(e){next(e)} });
router.post('/click/complete',async(req,res,next)=>{try {
  const b=req.body||{};
  if (!configured()) return res.json(response(b,-8));
  if (String(b.service_id)!==String(process.env.CLICK_SERVICE_ID) || String(b.action)!=='1') return res.json(response(b,-3));
  if (!verifySign(b,true)) return res.json(response(b,-1));
  const order=mongoose.isValidObjectId(b.merchant_trans_id)?await StoreOrder.findById(b.merchant_trans_id):null;
  if (!order) return res.json(response(b,-5));
  if (Number(b.amount)!==order.amount) return res.json(response(b,-2));
  if (order.prepareId!==Number(b.merchant_prepare_id)||order.clickTransId!==String(b.click_trans_id)) return res.json(response(b,-6));
  if (order.status==='PAID') return res.json(response(b,-4));
  if (order.status==='CANCELLED') return res.json(response(b,-9));
  if (Number(b.error)<0) {await StoreOrder.updateOne({_id:order._id,status:'PREPARED'},{$set:{status:'CANCELLED'}});return res.json(response(b,-9))}
  if (order.status!=='PREPARED') return res.json(response(b,-6));
  // Atomic payment and entitlement grant require MongoDB replica set transactions.
  const session=await mongoose.startSession();
  try {await session.withTransaction(async()=>{
    const fresh=await StoreOrder.findOne({_id:order._id,status:'PREPARED'}).session(session);
    if(!fresh) throw new Error('ORDER_CHANGED');
    if(fresh.kind==='PREMIUM') {
      const user=await User.findById(fresh.user).session(session);
      if(!user) throw new Error('USER_MISSING');
      const from=user.premiumUntil>new Date()?user.premiumUntil:new Date();
      user.premiumUntil=new Date(from.getTime()+fresh.planDays*86400000);
      await user.save({session});
    } else {
      const query={user:fresh.user,movie:fresh.movie,kind:fresh.kind,quality:fresh.kind==='DOWNLOAD'?fresh.quality:''};
      await StoreEntitlement.updateOne(query,{$setOnInsert:{...query,order:fresh._id}},{upsert:true,session});
    }
    fresh.status='PAID';fresh.paidAt=new Date();await fresh.save({session});
  })} finally {await session.endSession()}
  await publishAdminNotification({eventKey:`CLICK_PAYMENT:${order._id}`,type:'CLICK_PAYMENT',title:'CLICK orqali yangi to‘lov',message:`${order.title} · ${order.amount.toLocaleString('uz-UZ')} so‘m · ${order.kind}`,target:`/admin?tool=store&order=${order._id}`,amount:order.amount,metadata:{orderId:String(order._id),kind:order.kind}});
  return res.json(response(b,0,{merchant_confirm_id:order.prepareId}));
} catch(e){console.error('CLICK complete error:',e.message); next(e)} });
function verifySign(b,complete){
  const parts=[b.click_trans_id,b.service_id,process.env.CLICK_SECRET_KEY,b.merchant_trans_id];
  if(complete) parts.push(b.merchant_prepare_id);
  parts.push(b.amount,b.action,b.sign_time);
  if(parts.some(x=>x===undefined||x===null))return false;
  const expected=crypto.createHash('md5').update(parts.join('')).digest('hex');
  const actual=String(b.sign_string||'');
  if(actual.length!==expected.length)return false;
  return crypto.timingSafeEqual(Buffer.from(actual.toLowerCase()),Buffer.from(expected));
}
router.get('/admin/finance',requireAuth,requireAdmin,async(req,res,next)=>{try {
  const [stats,orders]=await Promise.all([
    StoreOrder.aggregate([{$match:{status:'PAID'}},{$group:{_id:'$kind',total:{$sum:'$amount'},count:{$sum:1}}}]),
    StoreOrder.find().sort({createdAt:-1}).limit(150).populate('user','name publicId').lean(),
  ]);
  res.json({stats,orders,withdrawal:{supported:false,message:'Pul yechish CLICK Merchant kabineti va shartnomangiz orqali amalga oshiriladi. Bu API orqali avtomatik chiqarish sozlanmagan.'}});
} catch(e){next(e)}});
export default router;
