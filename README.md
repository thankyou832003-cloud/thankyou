# GoldPay24 — Export

โปรเจกต์นี้ถูก export ออกจาก Lovable Cloud โดย **ตัดส่วนเชื่อมต่อ Supabase ที่ Lovable จัดการให้ออก**
เหลือ "ช่องว่าง" ให้คุณนำ Supabase project ของคุณเองมาเชื่อม

## ที่ต้องทำหลัง clone

1. ติดตั้ง deps: `bun install` (หรือ `npm install`)
2. แก้ไข `.env` ใส่ค่า Supabase ของคุณ:
   ```
   VITE_SUPABASE_URL="https://<your-ref>.supabase.co"
   VITE_SUPABASE_PUBLISHABLE_KEY="<your-anon-key>"
   VITE_SUPABASE_PROJECT_ID="<your-ref>"
   ```
3. แก้ `supabase/config.toml` ใส่ `project_id` ของคุณ
4. สร้าง schema ใน Supabase ใหม่ของคุณ — ตาราง/ฟังก์ชัน/RLS/buckets/edge functions ตามเดิม
   (ไฟล์ `supabase/functions/admin-status` และ `supabase/functions/board-admin` รวมไว้แล้ว)
5. Generate types ใหม่:
   ```bash
   npx supabase gen types typescript --project-id <PROJECT_REF> > src/integrations/supabase/types.ts
   ```
6. รัน `bun dev`

## สิ่งที่ตัดออก
- โฟลเดอร์ `src/integrations/lovable/`
- dependency `@lovable.dev/cloud-auth-js`, `lovable-tagger`
- ใน `Login.tsx` เปลี่ยนจาก `lovable.auth.signInWithOAuth` → `supabase.auth.signInWithOAuth` ตรง ๆ
- `src/integrations/supabase/types.ts` ถูกแทนที่ด้วย stub
- `.env` และ `supabase/config.toml` ถูกล้างค่า project ID เดิม
