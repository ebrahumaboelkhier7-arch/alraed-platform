# Alraed Education Platform

منصة تعليمية مبنية باستخدام React + Vite في الواجهة و Node.js + Express في الخادم مع SQLite كبداية.

## التشغيل المحلي

1. انسخ ملف البيئة:

```bash
cp .env.example .env
```

2. ثبّت الاعتماديات:

```bash
npm install
```

3. شغّل المشروع:

```bash
npm run dev
```

الخادم يعمل افتراضيًا على المنفذ `3000`.

## أوامر مهمة

```bash
npm run dev
npm run build
npm run start
npm run typecheck
npm run check:syntax
npm run db:check
```

## متغيرات البيئة الأساسية

- `JWT_SECRET`: مفتاح JWT الإجباري للإنتاج.
- `ALLOWED_ORIGINS`: قائمة origins مفصولة بفواصل للسماح عبر CORS.
- `MAX_IMAGE_UPLOAD_SIZE_MB`: الحد الأقصى لرفع الصور.
- `MAX_FILE_UPLOAD_SIZE_MB`: الحد الأقصى لرفع الملفات العامة.
- `PASSWORD_RESET_EXPIRES_MINUTES`: مدة صلاحية رمز استعادة كلمة المرور.
- `EXPOSE_PASSWORD_RESET_TOKEN`: يفضل أن تكون `false` في الإنتاج.

## ملاحظات أمان

- لا تضع أسرار داخل الكود أو ملفات نصية داخل المستودع.
- في الإنتاج يجب ضبط `JWT_SECRET` بقيمة قوية.
- يفضل تعطيل `EXPOSE_PASSWORD_RESET_TOKEN` في الإنتاج وربط الاستعادة برسائل بريد أو SMS لاحقًا.

## Docker

```bash
docker build -t alraed-platform .
docker run --env-file .env -p 3000:3000 alraed-platform
```
