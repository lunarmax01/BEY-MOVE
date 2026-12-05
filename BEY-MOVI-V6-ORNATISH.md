# BEY MOVI V6 — o‘rnatish va tekshirish

## Qaysi paket?
- `BEY-MOVI-V6-PATCH.zip`: mavjud lokal loyiha ustiga joylash uchun faqat yangi/o‘zgargan fayllar. Avval loyihangizdan zaxira nusxa oling.
- `BEY-MOVI-V6-CLEAN.zip`: kodning to‘liq nusxasi, lekin maxfiy `.env`, Git tarixi, yuklangan filmlar/cheklar, `node_modules` va build fayllari ataylab yo‘q. Eski `uploads` va shaxsiy sozlamalarni kerakli joyga o‘zingiz ko‘chiring.

## Talablar
- Node.js LTS 22, MongoDB ishlaydigan ulanish, `FFmpeg` va `ffprobe` PATH ichida.
- Windows tekshirish: `ffmpeg -version` va `ffprobe -version`.
- Ubuntu VPS misol: `sudo apt update && sudo apt install -y ffmpeg`.
- `server/.env` ichidagi MONGO_URI, SESSION_SECRET, CLIENT_URL va boshqa sozlamalar **GitHub'ga kirmasligi kerak**.
- `server/.env` ga `ENABLE_TRANSCODING=true` (default yoqilgan), `UPLOAD_DIR=/var/lib/bey-movi/uploads` (VPS da tavsiya), `VIDEO_PRESET=veryfast` qo‘shishingiz mumkin.
- Loyihaning ildizida `npm install`, keyin `npm run build` va `npm run dev`; VPS uchun `npm ci && npm run build && npm run start` (backendni PM2 bilan ishlating).
- `npm install` yoki `npm ci` Internet va npm registry talab qiladi.

## Avtomatik sifatlar
- Yangi kino qo‘shing: yuqori sifatli MP4, poster, kerak bo‘lsa banner, 144p–4K yuklab olish narxlarini kiriting.
- Server yuklangan videoning **haqiqiy balandligini** ffprobe bilan o‘lchaydi va faqat shu balandlikdan oshmagan sifatlarni ketma-ket FFmpeg orqali yaratadi.
- MongoDB `Movie.processing.status`: QUEUED → PROCESSING → READY (yoki FAILED). Admin do‘konidagi kino tanlash orqali holat ko‘rinadi; qayta ishga tushirish tugmasi bor.
- Yangi kino video hali ishlanayotganda eski MP4 oqimi ishlashi mumkin. READY bo‘lgach HLS master playlist ishlaydi va Chrome/Firefox/Edge'da hls.js orqali **Auto / qo‘lda sifat** tanlanadi. iOS Safari native HLS rejimida qo‘lda tanlash qurilmaga bog‘liq.
- Admin `/admin/movies/:id/download-prices` orqali tayyor sifatlar narxini o‘zgartiradi. Narx 0 bo‘lsa yuklab olish bepul, ammo tomosha huquqi hali ham talab qilinadi.
- **Eski kinolar avtomatik qayta ishlanmaydi**; admin paneldagi **Video sifatlarini qayta yaratish** tugmasini bosing.
- **Serial qismlari hozircha avvalgi MP4 player bilan ishlaydi**; HLS avtomatlashtirish hozir bitta kino MP4 uchun qo‘shilgan.
- Ko‘p variantli transkodlash disk joyi va protsessorni sezilarli sarflaydi. 50GB VPS 5GB source + variant MP4 + HLS segmentlari uchun yetmasligi mumkin; xavfsiz disk maydoni va alohida worker tavsiya qilinadi.
- Ishlov berish jarayoni hozir ilova jarayonida navbat bilan bajariladi; katta production yuklamasida maxsus worker/queue va object storage qo‘shish kerak.

## Admin, slider va premium
- Admin sahifada kino qo‘shish, serial, slider, sahifalar, Premium, CLICK/Store, foydalanuvchilar va xavfsizlik **alohida tugmalardan** ochiladi.
- Modal ochilganda fon xiralashadi, sahifa scroll'i bloklanadi. X, Escape yoki fon bo‘sh joyiga **ikki marta bosish** oynani yopadi.
- Slider: 12 ta uslub, almashish oralig‘i 2–30 soniya, o'tish davomiyligi 0.2–2 soniya, auto aylanish yoqish/o‘chirish.
- Premium tarif bosilganda to‘lov oynasi ochiladi. CLICK'ning haqiqiy to‘lovi faqat Merchant va HTTPS callback sozlanib tekshirilgandan keyin ishlaydi.

## Rasm fayllari (keyin o‘zingiz qo‘ying)
`client/public/` ichiga:
- `logo.png` — asosiy va kirish animatsiyasi logosi, tavsiya shaffof PNG.
- `favicon.png` — tab belgisi, 512 × 512.
- `apple-touch-icon.png` — iOS belgisi, 180 × 180.
- `og-image.jpg` — havola preview, 1200 × 630.

`client/index.html` dagi `og:image` absolute URL hozir `https://bey-move.vercel.app/og-image.jpg`. Agar domainingiz o‘zgarsa, ushbu qiymatni o‘zingizning **ishlaydigan HTTPS domeningiz** bilan almashtiring.

## Sinov rejasi
1. `npm run build` xatosiz tugasin.
2. Admin login qilib kino yuklasin, admin paneldagi processing holatini tekshirsin.
3. FFmpeg tugagach play bosing; 144p ... originaldan oshmagan sifatlar chiqsin, Auto va qo‘lda almashtiring.
4. Browser network orqali HLS segments uchun sessiyasiz 401/403, sotib olinmagan kino uchun 403 ekanligini tekshiring.
5. Admin sifat narxini yangilang, real CLICK callbackdan oldin to‘lovni haqiqiy deb belgilamang.
6. Slider animatsiya/vakt sozlang, sahifani yangilang va saqlanganini tekshiring.
7. Profil Premium tarif oynasida X/Esc/double click, orqa scroll blokini tekshiring.
8. Rasmlarni public papkaga qo‘ygach, og:image preview va faviconni productionda tekshiring.

## Holat va cheklovlar
JavaScript/JSX sintaksis tekshirildi. Lokal FFmpeg 240p MP4/HLS 1 soniyali sinovda ishladi. Paketni ushbu muhitda `npm install` qilib frontend build'ni to‘liq tekshirish tarmoq cheklovi sababli amalga oshmadi. MongoDB, 5GB real video, CLICK merchant yoki VPS bilan jonli integratsion test ham bajarilmadi. Production to‘lovlarini bularni tekshirmasdan yoqmang.
