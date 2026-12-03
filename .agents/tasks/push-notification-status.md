# Web Push Notification — สถานะระบบ

## สรุปสั้น

**โค้ดพร้อม 100% แล้ว** ทั้ง frontend, backend, และ database schema  
**ENV vars พร้อมแล้วบน Vercel Production** (ครบ 4 ตัว)  
**จุดเดียวที่ยังไม่แน่ใจ**: SQL migration `20261118_external_push.sql` ถูกรันใน Supabase จริงหรือยัง — ต้องตรวจยืนยัน  
**ปัญหา ESM เดิม** (`require() of web-push`) แก้ไขแล้วในโค้ดปัจจุบัน

---

## รายละเอียดแต่ละจุด

---

### 1. Frontend — ExternalMachinesPage.tsx: ปุ่มเปิด/ปิดแจ้งเตือน ✅

**ไฟล์**: `frontend/src/components/Floors/ExternalMachinesPage.tsx`

หน้านี้ render component `<ExternalPushSettings>` โดยตรง:

```tsx
// บรรทัด 88
<ExternalPushSettings
  key={`push:${account?.id ?? "local"}:${mode}`}
  accountId={account?.id}
  cloud={mode === "cloud"}
/>
```

**ไฟล์**: `frontend/src/components/Floors/ExternalPushSettings.tsx`

Component นี้มีปุ่มเปิด/ปิดครบถ้วน:
- เช็ค `supported` (SecureContext + ServiceWorker + PushManager + Notification API)
- Register `/push-sw.js` ผ่าน `navigator.serviceWorker.register('/push-sw.js', { scope: '/' })`
- ปุ่ม "เปิดแจ้งเตือน" / "ปิดแจ้งเตือน" แสดงเมื่อ: เข้าสู่ระบบแล้ว + เลือก cloud mode + browser รองรับ + config.available = true
- เรียก `Notification.requestPermission()` ก่อน subscribe เสมอ
- จัดการ iOS (ต้องเพิ่มไปยังหน้าจอโฮมก่อน) ถูกต้อง

**ผล**: ✅ พร้อม — ปุ่มมี Service Worker register มี

---

### 2. Frontend — push-sw.js ✅

**ไฟล์**: `frontend/public/push-sw.js`

มีอยู่และมีเนื้อหาครบ:
- `install` → `skipWaiting()`
- `activate` → `clients.claim()`
- `push` → แสดง notification พร้อม title, body, icon, badge, tag, data.url
- `notificationclick` → ค้นหา window เดิม navigate ไปยัง URL หรือเปิด window ใหม่ (ตรวจ origin safety ก่อน)

Default payload: `title = 'เครื่องนอกผลิตเสร็จแล้ว'`, `body = 'เปิดดูสถานะเครื่องนอกของคุณ'`

**ผล**: ✅ ครบ

---

### 3. API — api/lib/externalPush.ts: subscribe + dispatch ✅

**ไฟล์**: `api/lib/externalPush.ts`

| Function | สถานะ | หน้าที่ |
|---|---|---|
| `pushConfigured()` | ✅ | ตรวจว่า env vars ครบ |
| `validateSubscription()` | ✅ | ตรวจ endpoint (fcm/mozilla/apple เท่านั้น) + กุญแจ p256dh/auth |
| `authorizedCron()` | ✅ | ตรวจ `Authorization: Bearer <CRON_SECRET>` แบบ timing-safe |
| `externalPushAccount()` | ✅ | จัดการ GET (config), POST (subscribe + status check), DELETE (unsubscribe) |
| `externalPushDispatch()` | ✅ | Cron dispatcher — claim จาก queue, ส่ง push ทีละ 10, retry/cleanup หาก 404/410 |
| `notificationPayload()` | ✅ | สร้าง payload title/body/tag/url |
| `getWebPush()` (dynamic import) | ✅ | แก้ปัญหา ESM แล้ว — ใช้ `import()` แทน `require()` |

**ผล**: ✅ ครบทั้ง subscribe และ dispatch

---

### 4. API — api/index.ts: routes ✅

**ไฟล์**: `api/index.ts` บรรทัด 168–170

```ts
if (segments[0] === 'external-push-dispatch') return externalPushDispatch(req, res);
if (segments[0] === 'external-account') return externalAccountHandler(req, res, segments);
```

Route `/api/external-push-dispatch` → `externalPushDispatch` ✅

**ไฟล์**: `api/lib/externalAccounts.ts` บรรทัด 126

```ts
if (route === 'push') return await externalPushAccount(req, res, owner, digest(token));
```

Route `/api/external-account/push` → `externalPushAccount` (ผ่าน `externalAccountHandler`) ✅

> หมายเหตุ: ชื่อ route ใน Cron SQL คือ `/api/external-push-dispatch` ตรงกับโค้ด

**ผล**: ✅ ทั้งสอง route มี

---

### 5. Database Schema — ตาราง push ✅ (migration ไฟล์พร้อม — ต้องตรวจว่ารันแล้ว)

**Migration file**: `supabase/migrations/20261118_external_push.sql`

ตารางที่กำหนดใน migration:

| ตาราง | มีในไฟล์ |
|---|---|
| `external_push_subscriptions` | ✅ (id, owner_id, session_hash, endpoint, subscription, created_at) |
| `external_push_deliveries` | ✅ (id, subscription_id, timer_id, run_start, duration, due_at, next_attempt_at, attempts, lease_until, sent_at) |

Trigger/Function ที่กำหนด:
- `external_push_schedule_timer()` — ใส่ delivery เมื่อ timer เปลี่ยนสถานะเป็น running ✅
- `external_push_schedule_device()` — ใส่ delivery เมื่อมี subscription ใหม่ ✅
- `external_push_claim()` — claim งานพร้อม FOR UPDATE SKIP LOCKED ✅

**หมายเหตุ**: `schema.sql` (ไฟล์หลัก) ไม่มีตาราง push เพราะอยู่ใน migration แยก  
ต้องตรวจใน Supabase SQL Editor ว่าตารางเหล่านี้ถูกสร้างจริงหรือยัง

**ผล**: ✅ โค้ด migration พร้อม / ⚠️ ต้องยืนยันว่า migration รันใน Supabase production แล้ว

---

### 6. package.json — web-push dependency ✅

**ไฟล์**: `package.json` (root)

```json
"dependencies": {
  "web-push": "^4.0.0"
},
"devDependencies": {
  "@types/web-push": "^3.6.4"
}
```

**ผล**: ✅ มี และเป็น version 4.x (ESM-only รุ่นใหม่) — โค้ดแก้ด้วย dynamic import แล้ว

---

### 7. ENV vars ✅ Vercel Production / ⚠️ .env.local ไม่ครบ

#### Vercel Production (ตรวจผ่าน `vercel env ls`):

| Variable | Vercel Production |
|---|---|
| `WEB_PUSH_PUBLIC_KEY` | ✅ Secret |
| `WEB_PUSH_PRIVATE_KEY` | ✅ Secret |
| `WEB_PUSH_SUBJECT` | ✅ Secret |
| `CRON_SECRET` | ✅ Secret |
| `SUPABASE_URL` | ✅ Secret |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ Secret |

#### .env.local (local dev):

| Variable | สถานะ |
|---|---|
| `SUPABASE_URL` | ✅ มี |
| `SUPABASE_SERVICE_ROLE_KEY` | ✅ มี |
| `WEB_PUSH_PUBLIC_KEY` | ❌ ไม่มี |
| `WEB_PUSH_PRIVATE_KEY` | ❌ ไม่มี |
| `WEB_PUSH_SUBJECT` | ❌ ไม่มี |
| `CRON_SECRET` | ❌ ไม่มี |

ค่าจริงมีอยู่ใน `.env.push.local` (ไฟล์แยก) แต่ยังไม่ได้ merge เข้า `.env.local`

**ผล**: ✅ Vercel Production พร้อม / ⚠️ local dev ต้อง merge `.env.push.local` เข้า `.env.local`

---

## สรุปสิ่งที่พร้อมแล้ว vs สิ่งที่เหลือ

### ✅ พร้อมแล้ว
1. **push-sw.js** — Service Worker ครบ
2. **ExternalPushSettings** — UI ปุ่มเปิด/ปิด + logic ครบ
3. **ExternalMachinesPage** — render `<ExternalPushSettings>` แล้ว
4. **externalPush.ts** — subscribe, dispatch, validation ครบ
5. **api/index.ts** — route `/api/external-push-dispatch` และ `/api/external-account/push` มีแล้ว
6. **externalAccounts.ts** — route `push` ต่อไปยัง `externalPushAccount` แล้ว
7. **web-push ^4.0.0** — มีใน package.json + แก้ ESM issue ด้วย dynamic import แล้ว
8. **ENV vars บน Vercel Production** — ครบ 4 ตัว
9. **Supabase Cron SQL** — ไฟล์ `external_push_cron.sql` พร้อม และ `.env.push-cron.sql` มี secret แล้ว
10. **Migration SQL** — `20261118_external_push.sql` เขียนครบ

### ⚠️ สิ่งที่ต้องตรวจ/ทำก่อนใช้งาน

#### ต้องทำก่อน (Critical)
1. **ยืนยันว่า migration รันใน Supabase แล้ว** — เปิด Supabase SQL Editor แล้วรัน:
   ```sql
   select table_name from information_schema.tables
   where table_schema = 'public'
   and table_name in ('external_push_subscriptions', 'external_push_deliveries');
   ```
   ถ้าไม่เจอ 2 ตาราง ให้รันไฟล์ `supabase/migrations/20261118_external_push.sql` ใน SQL Editor

2. **ยืนยันว่า Supabase Cron ทำงานอยู่** — ตรวจใน Supabase Dashboard > Database > Extensions ว่า `pg_cron` เปิดอยู่ และรัน:
   ```sql
   select jobname, schedule, active from cron.job where jobname = 'external-machine-push';
   ```
   ถ้าไม่เจอ ให้รันไฟล์ `.env.push-cron.sql` ใน SQL Editor (ไฟล์นี้มี secret อยู่ — เก็บไว้ส่วนตัว)

#### ทำสำหรับ local dev (ไม่บล็อก production)
3. **Merge .env.push.local เข้า .env.local** เพื่อทดสอบ push ใน local dev:
   ```
   cat .env.push.local >> .env.local
   ```

---

## ขั้นตอนทดสอบหลังยืนยัน Supabase

1. เปิด https://backoffice-pixel.vercel.app บนมือถือ (หรือ Chrome desktop)
2. เข้าสู่ระบบในหน้า "เครื่องนอก"
3. เลือก "บัญชีของฉัน"
4. กด "เปิดแจ้งเตือน" → อนุญาต notification
5. ตั้งเวลาสั้น ๆ (เช่น 1 นาที) บนเครื่องใดก็ได้ในบัญชี
6. ปิดหน้าเว็บ — รอแจ้งเตือนมา

ถ้า Cron ทำงานแล้ว การแจ้งเตือนจะมาภายใน 1–2 นาทีหลังเวลาครบ
