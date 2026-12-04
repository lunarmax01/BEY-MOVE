# BEY MOVI — Google orqali avtomatik ro‘yxatdan o‘tish

Google login tugmasi `client/src/IdentityUI.jsx` da mavjud. **Client ID bo‘lmaguncha tugma ishlamaydi**.

1. Google Cloud Console'da OAuth consent screen sozlang, Web application OAuth Client ID yarating.
2. Authorized JavaScript origins: `http://localhost:5173` va production domeningiz, masalan `https://bey-move.vercel.app`.
3. `client/.env.local` ichiga `VITE_GOOGLE_CLIENT_ID=...apps.googleusercontent.com` qo‘shing.
4. `server/.env` ichiga **shu Client ID** uchun `GOOGLE_CLIENT_ID=...apps.googleusercontent.com` qo‘shing.
5. Frontend va backendni qayta ishga tushiring (`npm run dev`).
6. Google kirganda server token imzosini va audience'ni tekshiradi, yangi foydalanuvchi uchun avtomatik MongoDB user va sessiya yaratadi. Google emailga ega mavjud password akkaunt tasdiqsiz bog‘lanmaydi.
7. Agar Google foydalanuvchisida telefon yoki tug‘ilgan sana bo‘lmasa, `/complete-profile` ochiladi. Ular to‘ldirilishi yoki o‘tkazib yuborilishi mumkin. Tug‘ilgan sana Google'dan avtomatik olinmaydi.
8. To‘ldirilgan profil `PATCH /api/auth/profile` bilan saqlanadi; 30 kunlik tahrir cheklovi saqlanadi. O‘tkazib yuborish `/api/auth/profile/skip-setup` orqali ishlaydi va cheklovni yoqmaydi.
9. Production uchun VPS backendni HTTPS bilan ulash, Vercel API rewrite, sessiya va Google origin sozlamalarini tekshirish kerak.

Maxfiy `.env` fayllarini GitHub'ga yuklamang. Google OAuth Client ID maxfiy hisoblanmaydi, ammo admin va MongoDB parollarini kodga yozmang.
