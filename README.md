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
- Ma'lumotlar `data/db.json` faylida. Bitta server uchun yetadi; jiddiy foydalanishda PostgreSQL kerak.
- Email tasdiqlash va parolni tiklash hali yo'q.
# travelmate
