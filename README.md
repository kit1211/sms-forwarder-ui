# OTP Inbox — Forward SMS to REST API Receiver

หน้าเว็บและ API สำหรับรับ SMS ที่ส่งต่อมาจากแอป Android
[Forward SMS to REST API](https://forward-sms-to-rest-api.com/forward_sms_to_rest_api.php) มาเก็บใน SQLite
และดูข้อความ / OTP ผ่านหน้าเว็บที่รองรับ Dark Mode

- **Stack**: Next.js 16 (App Router) + React 19 + Tailwind 4 + shadcn/ui + Bun
- **Database**: SQLite ผ่าน `@libsql/client`
  - Local: ไฟล์ `./data/sms.db`
  - Production (Vercel): [Turso](https://turso.tech) (libSQL, SQLite-compatible)
- **Deploy**: Vercel (Node.js runtime)

## Features

- รับ SMS ผ่าน `GET` หรือ `POST` `/api/sms` (รองรับ form-urlencoded, JSON, query string)
- **เปิด/ปิดการตรวจ API key ได้** — ตั้งครั้งเดียวในหน้า Settings (เปิดเพื่อความปลอดภัย, ปิดเพื่อ setup ในแอปง่ายขึ้น)
- หน้า Inbox: ค้นหาข้อความ, กรองตามเบอร์, แสดงเฉพาะที่มี OTP
- จับและ highlight รหัส OTP อัตโนมัติ + ปุ่ม copy
- Auto-refresh ข้อความใหม่ (ปรับช่วงเวลาได้)
- **PIN 6 หลักป้องกันหน้า Settings** (UI แบบ OTP input, PBKDF2 hashed, HMAC-signed cookie session 7 วัน)
- Dark / Light / System theme (`next-themes`)
- Retention policy ลบข้อความเก่าอัตโนมัติ

## Security model

- หน้า `/` (Inbox) — เปิดสาธารณะ ไม่ต้องล็อกอิน (ใช้กับใคร? ใครเข้าถึง URL ได้ก็เห็นข้อความ — ถ้าต้องการล็อก ให้วาง app หลัง reverse proxy หรือ deploy ใต้ domain ส่วนตัว)
- หน้า `/settings` — ครั้งแรกตั้ง PIN 6 หลัก หลังจากนั้นต้องป้อน PIN เพื่อเข้าใช้งาน (cookie session 7 วัน)
- `/api/sms` — เลือกได้ว่าจะเปิดหรือปิดการตรวจ API key (เปลี่ยนใน Settings)

## Prerequisites

- [Bun](https://bun.com) ≥ 1.1
- บัญชี [Turso](https://turso.tech) (สำหรับ deploy บน Vercel — มี free tier)

## Local development

```bash
bun install
bun run dev
```

เปิด <http://localhost:3000>

ครั้งแรกที่รัน app จะ:
1. สร้างไฟล์ `./data/sms.db` ให้อัตโนมัติ
2. สุ่ม API key ให้ — ดูได้ในหน้า `/settings`

### ส่ง SMS ทดสอบ

```bash
curl -X POST "http://localhost:3000/api/sms" \
  -H "x-api-key: <PASTE_KEY_FROM_/settings>" \
  -d "phone=0812345678" \
  -d "text=Your verification code is 837461"
```

ควรเห็นข้อความขึ้นในหน้า `/`

### ตั้งค่าในแอป Forward SMS to REST API

ไปที่หน้า `/settings` แล้วคัดลอก URL (GET หรือ POST) ไปวางที่ฟิลด์ `Server URL` ในแอป
- ถ้าเลือก **GET**: URL ที่หน้า Settings จะมี `key=...&phone=%phonenumber%&text=%text%` ให้แล้ว
- ถ้าเลือก **POST**: ใช้ URL หลัก แล้วเพิ่ม HTTP header `x-api-key: <YOUR_API_KEY>` ในแอป (ตั้งใน Advanced)

## Deploy บน Vercel

1. **สร้าง Turso DB**
   ```bash
   curl -sSfL https://get.tur.so/install.sh | bash
   turso auth signup
   turso db create sms-ui
   turso db show sms-ui --url
   turso db tokens create sms-ui
   ```

2. **Push repo ขึ้น GitHub** แล้ว import ใน Vercel

3. **ตั้งค่า Environment Variables** ใน Vercel project settings:
   | Name | Value |
   | --- | --- |
   | `TURSO_DATABASE_URL` | `libsql://...turso.io` |
   | `TURSO_AUTH_TOKEN`   | `eyJhbGciOi...` |

4. **Deploy** — Vercel จะ build ด้วย Bun อัตโนมัติเมื่อเจอ `bun.lock`

5. หลัง deploy เสร็จ เข้า `https://<your-app>.vercel.app/settings`
   เพื่อดู API key แล้วเอาไปใส่ในแอปมือถือ

> **ทำไมต้องใช้ Turso?** Vercel serverless function มี filesystem ที่เป็น read-only ที่ runtime
> SQLite แบบไฟล์จะไม่ persist ข้าม request ครับ Turso คือ SQLite (libSQL) ที่รันเป็น service
> ใช้ driver `@libsql/client` ตัวเดียวกับตอน dev — wire format เหมือน SQLite ทุกประการ

## API Reference

### `POST /api/sms` / `GET /api/sms`

รับข้อความจากแอป Forward SMS to REST API

**Auth**: ขึ้นกับ Setting `requireApiKey`
- เปิด (default): ต้องส่ง API key ผ่าน query `?key=`, header `x-api-key`, หรือ `Authorization: Bearer <key>`
- ปิด: รับทุกคน (เหมาะกับ network ส่วนตัว)

| Field | Type | Required |
| --- | --- | --- |
| `phone` | string | ✓ |
| `text` | string | ✓ |
| `sim` | string | |
| `device` | string | |
| `extra1`, `extra2` | string | |

**Response**: `200 OK` body = `OK` (ตามที่แอปคาด — ถ้าไม่ใช่ OK แอปจะถือว่าล้มเหลวแล้ว retry)

### `GET /api/messages`

ดูรายการข้อความ

Query params:
- `q` — ค้นในข้อความ + เบอร์ (LIKE)
- `phone`, `device`, `sim` — exact match
- `from`, `to` — Unix epoch ms
- `hasOtp=1` — เฉพาะที่จับ OTP ได้
- `limit` (1–500, default 50), `offset`

### `DELETE /api/messages/:id` / `DELETE /api/messages`

ลบข้อความเดี่ยว / ลบทั้งหมด

### `GET /api/settings` / `PUT /api/settings`

อ่าน / อัปเดต settings (เก็บใน DB ตาราง `settings`)

**Auth**: ถ้าตั้ง PIN ไว้แล้ว ต้องมี cookie `sms_settings_session` ที่ valid (ได้จาก `/api/settings/unlock`)

```jsonc
PUT /api/settings
{
  "appName": "OTP Inbox",
  "retentionDays": 30,
  "autoRefreshSeconds": 10,
  "requireApiKey": false,    // เปิด/ปิดการตรวจ API key ใน /api/sms
  "rotateApiKey": true       // สร้าง API key ใหม่
}
```

### `POST /api/settings/unlock`

ปลดล็อค session ด้วย PIN 6 หลัก

```jsonc
POST /api/settings/unlock
{ "pin": "123456" }
// → 200 + Set-Cookie หรือ 401 unauthorized
```

### `POST /api/settings/lock`

ล้าง cookie (ออกจากระบบ)

### `PUT /api/settings/pin` / `DELETE /api/settings/pin`

ตั้ง / เปลี่ยน / ลบ PIN

```jsonc
// ตั้งครั้งแรก (ยังไม่มี PIN)
PUT /api/settings/pin
{ "newPin": "123456" }

// เปลี่ยน PIN เดิม (ต้องมี cookie หรือ currentPin)
PUT /api/settings/pin
{ "currentPin": "123456", "newPin": "999999" }

// ลบ PIN — หน้า Settings เปิดสาธารณะอีกครั้ง
DELETE /api/settings/pin
{ "currentPin": "999999" }   // ถ้าไม่มี cookie
```
