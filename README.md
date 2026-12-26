# TravelMate

Aviabilet bron qilish va hamroh sayohatchilarni topish uchun demo sayt (NestJS + oddiy HTML/JS + three.js).

## Ishga tushirish

Node.js 22 yoki yangiroq kerak.

```bash
npm install
cp .env.example .env    # Windows: copy .env.example .env
npm run start:dev
```

Sayt: http://localhost:3000

## Google orqali kirishni yoqish

1. https://console.cloud.google.com/apis/credentials ga kiring, loyiha yarating.
2. "OAuth consent screen" ni to'ldiring (External). Test rejimida o'z emailingizni "Test users" ga qo'shing.
3. "Create credentials" → "OAuth client ID" → "Web application".
4. "Authorized redirect URIs" ga aynan shuni yozing: `http://localhost:3000/auth/google/callback`
5. Client ID va Client secret'ni `.env` ga yozing va serverni qayta yoqing.

Saytni internetga chiqarsangiz, `APP_URL` ni `https://sizning-domen` qiling va shu domenning callback manzilini ham Google'ga qo'shing.
`.env` faylini GitHub'ga yuklamang.

## Vercel'ga joylash

1. Kodni GitHub'ga yuklang (`.env` yuklanmaydi).
2. vercel.com → Add New → Project → repozitoriyni tanlang → Deploy. Birinchi deploy bazasiz ishlamaydi, bu normal.
3. Loyihada Storage → Neon (Postgres) yarating va ulang. `DATABASE_URL` o'zi qo'shiladi.
4. Settings → Environment Variables: `APP_URL` (`https://loyiha-nomi.vercel.app`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
5. Google Console'da shu domenni origin, `https://loyiha-nomi.vercel.app/auth/google/callback` ni redirect URI qilib qo'shing.
6. Deployments → Redeploy.

## Imkoniyatlar

- Email/parol va Google orqali kirish, 14 kunlik sessiya
- 3D globus, 3D shahar kartalari, saqlangan shaharlar
- Reys qidirish, saralash, samolyot joylari xaritasi (Economy/Business)
- Kabinet: keyingi safargacha sanoq, statistika, QR kodli chipta, chop etish, safar ro'yxati
- Hamrohlar (faqat rozi bo'lganlar ko'rinadi) va shahar bo'yicha chat xonalari

## Test

```bash
npm test
```

## Cheklovlar

- Reyslar va narxlar demo; to'lov yo'q.
- Ma'lumotlar bitta JSON hujjatda (lokalda `data/db.json`, serverda Postgres). Demo va kichik auditoriya uchun; foydalanuvchilar ko'paysa alohida jadvallarga o'tish kerak.
- Rate limit har bir server nusxasida alohida hisoblanadi.
- Email tasdiqlash va parolni tiklash hali yo'q.
