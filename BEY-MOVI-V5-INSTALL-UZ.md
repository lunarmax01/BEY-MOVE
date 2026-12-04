# BEY MOVI V5 — CLICK + Movie Store

## Nimalar bor
- Bepul / Premium / alohida sotiladigan kino turi (admin yangi kino qo‘shayotganda va keyin boshqaradi)
- Sifat bo‘yicha alohida yuklab olish fayli va narx: 360p, 480p, 720p, 1080p, 4K
- Kino tomosha huquqi, komment va reytingga kirish serverda tekshiriladi
- CLICK Shop API Prepare / Complete, imzo tekshiruvi, tranzaksiya holati va foydalanuvchi huquqlari
- Premium CLICK checkout va avvalgi qo‘lda chek yuborish varianti
- Profil -> Sotib olgan kinolarim, to‘lov tarixi
- Admin moliya: real tasdiqlangan to‘lovlardan tushumlar, tranzaksiyalar

## O‘rnatish
1. Loyihangizning zaxira nusxasini saqlang.
2. ZIP ichidagi patch fayllarini ayni yo‘llariga ko‘chiring. `node_modules`, `.env`, foydalanuvchi fayllari almashtirilmaydi.
3. `server/.env` fayliga maxfiy ma'lumotlarni faqat O‘ZINGIZ kiriting:

```
CLICK_SERVICE_ID=YOUR_CLICK_SERVICE_ID
CLICK_MERCHANT_ID=YOUR_CLICK_MERCHANT_ID
CLICK_SECRET_KEY=YOUR_CLICK_SECRET_KEY
CLIENT_URL=http://localhost:5173
```

4. CLICK Merchant kabinetida **HTTPS** backend manzilingizga server-to-server Shop API callbacklarni o‘rnating:
   - Prepare: `https://api.your-domain.uz/api/store/click/prepare`
   - Complete: `https://api.your-domain.uz/api/store/click/complete`
   - Return URL: foydalanilayotgan frontend saytingizga.
   - `https://api.your-domain.uz` faqat namuna; o‘zingizning haqiqiy backend domeningizni kiriting.
5. `npm install`, backend va frontendni qayta ishga tushiring.
6. Avval CLICK sinov rejimida kichik summalar, noto‘g‘ri imzo, takror callback, noto‘g‘ri summa va bekor qilish holatlarini tekshiring. Keyin merchant tarafda live rejimini yoqing.

## Muhim cheklovlar
- Real mablag‘ni CLICK Merchant balansidan avtomatik chiqarish API'si bu paketda YO‘Q. Admin panel faqat hisobot va hisob-kitob izohini beradi. Yechish Click shartnomasi/merchant kabinetiga bog‘liq.
- To‘lov webhooklarini qo‘lda browserdan POST qilib tasdiqlamang. Faqat CLICK imzosi tekshirilgan callback to‘lovni PAID qiladi.
- CLICK server-to-server endpointlar HTTPS production backend bo‘lishi kerak. Lokal `localhost`ga CLICK internetdan callback yubora olmaydi.
- To‘lov va entitlement bitta MongoDB transaction ichida yangilanadi: MongoDB replica set (Atlas) kerak. MongoDB Atlas SSL va IP ulanishi ishlab turishi shart.
- Materiallar litsenziya va tarqatish huquqlariga mos bo‘lishi kerak.
- Video `controlsList="nodownload"` o‘zi mualliflik himoyasi/DRM emas; xavfsizlik backend ruxsatlarida, haqiqiy DRM alohida.
- Bir sifatni qayta yuklasangiz, yangi fayl ishlatiladi. Oldingi yuklab olish huquqi saqlanadi.
- Ilgari Premium sifatida qo‘shilgan filmlar ushbu versiyada ham Premium sifatida tekshiriladi.
- ZIP ichidagi `.env`, `.env.local`, chek rasmlari va keshlangan paketlar ataylab chiqarib tashlangan.

## Tekshiruv
- `node --check server/src/server.js`
- `node --check server/src/routes/store.js`
- `node --check server/src/routes/movies.js`
- `node --check server/src/routes/admin.js`
- `npm run build` (client dependencies o‘rnatilgandan so‘ng)
- `/api/store/configuration` -> `clickAvailable: true` production sozlanganida
- `/api/store/admin/finance` admin sessiyasi talab qiladi
- Sotiladigan kino xarididan oldin `/api/movies/:id/stream` -> 403; to‘lov tasdiqlangach -> 206/200

## Ma'lumotlar
- `StoreOrder` va `StoreEntitlement` yangi kolleksiyalar sifatida Mongoose orqali yaratiladi.
- `Movie` modeli `accessType`, `purchasePrice`, `downloadOptions` maydonlari bilan kengaygan.
