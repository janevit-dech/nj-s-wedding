# NeenNeen & JameJame — Wedding e-card

การ์ดเชิญงานแต่งงานออนไลน์ (e-card) แบบหน้าเดียว สไตล์วาดมือ (ดีไซน์ B2A)
เป็นเว็บ static ล้วน (HTML + CSS + inline SVG + JS เล็กน้อยสำหรับฟอร์ม) ไม่มี build step ไม่มี dependency
deploy ขึ้น Vercel ได้ทันที

## โครงสร้างไฟล์

```
index.html           หน้าการ์ดเชิญ + ฟอร์ม RSVP (JS ท้ายไฟล์)
styles.css           สี/ฟอนต์/เลย์เอาต์ทั้งหมด
photos/              รูปที่ใช้ในหน้า (couple-drawing.png, prewedding.jpg, venue.jpg, nj-balloon.png)
apps-script/rsvp.gs  โค้ด Google Apps Script รับคำตอบ RSVP ลง Google Sheet (ไม่ถูก deploy ขึ้นเว็บ)
base/                ไฟล์ดีไซน์อ้างอิงชุดเก่า — ไม่ได้ถูกใช้ตอน runtime
```

## ส่วนประกอบของหน้า

1. Hero สีส้ม — "We're getting married!", ภาพวาดบ่าวสาว, วันที่ 03.04.2027, ขอบกระดาษฉีก
2. ข้อความชวน "ถึงทุกคนที่รัก"
3. รูปพรีเวดในกรอบแสตมป์
4. ปฏิทินเมษายน วงวันที่ 3
5. กำหนดการ — 08:45 ลงทะเบียนรอบญาติๆ · 09:00 พิธีหมั้น · 09:30 พิธียกน้ำชา · 10:30 ลงทะเบียนรอบเพื่อนๆ · 10:45 ฉลองมงคลสมรส (บุฟเฟต์)
6. สถานที่ — The Barn at The Upper Ground (จตุจักร) + ปุ่มเปิด Google Maps
7. RSVP — ชื่อ (มี autocomplete จากรายชื่อแขก พิมพ์อย่างน้อย 3 ตัวอักษร), มาได้/มาไม่ได้, จำนวนคน, ชื่อคนที่มาด้วย (บังคับกรอกช่องละคนเมื่อมา 2 คนขึ้นไป ค้นจากลิสต์ได้), ข้อความ (ตอบภายใน 31 ม.ค. 2570)
8. Dress code — หัวใจ 5 สี
9. Footer — ลูกโป่ง nj + "แล้วเจอกันนะ!"

เลย์เอาต์: มือถือเป็นการ์ดเต็มจอบนพื้นฟ้า, ตั้งแต่ 600px ขึ้นไปการ์ดอยู่กลางจอ
ขยาย 1.3 เท่า (กว้าง ~507px) พร้อมลายประดับลอยรอบ ๆ

เวลาแก้ `styles.css` ให้เพิ่มเลข `?v=` ในลิงก์ stylesheet ของ `index.html` ด้วย กันเบราว์เซอร์จำไฟล์เก่า

## การเชื่อม RSVP กับ Google Sheet

ฟอร์ม RSVP ในการ์ดจะ POST ไปที่ Google Apps Script Web App ซึ่งเขียนแถวใหม่ลงแท็บแรกของ Sheet
คอลัมน์: `เวลา | ชื่อ | เข้าร่วม | จำนวน | ข้อความ | ตรงกับแขก | สถานะการจับคู่ | มากับ (ในลิสต์) | คนนอกลิสต์ (+1) | นับจริง | หมายเหตุ` (สองคอลัมน์จับคู่กรอกเอง)

**นับจริง** คือจำนวนคนที่หักคนซ้ำแล้ว ยอดรวมอยู่ที่ช่อง N1 ให้ใช้ยอดนี้ อย่ารวมจากคอลัมน์ "จำนวน"
ชีตที่ใช้: <https://docs.google.com/spreadsheets/d/1sZ5Mk2kQEWGntLENqeEjuI-sNw2-wLjsAEJG939-ORo/edit>

### ขั้นตอนตั้งค่า (ทำครั้งเดียว)

1. เปิดชีตด้านบน (หรือชีตไหนก็ได้ที่จะเก็บคำตอบ)
2. ใน Sheet เปิด **Extensions → Apps Script** แล้ววางโค้ดทั้งหมดจาก `apps-script/rsvp.gs` แทนของเดิม
3. กด **Deploy → New deployment → Web app** ตั้งค่า:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. คัดลอก **Web app URL** (ลงท้าย `/exec`) มาใส่ในตัวแปร `RSVP_ENDPOINT` ใน `<script>` ท้าย `index.html`
5. ทดสอบส่งฟอร์ม 1 ครั้ง แล้วเช็กว่ามีแถวใหม่ขึ้นใน Sheet

### รายชื่อแขกสำหรับ autocomplete

ช่องชื่อค้นจากชื่อ IG/Facebook เท่านั้น พิมพ์ครบ 3 ตัวอักษรแล้วจะขึ้นชื่อที่ตรงให้เลือก (สูงสุด 6 ชื่อ)
โดยดึงจากคอลัมน์หัว **IG/FB** ในแท็บ **Jame** และ **Neens** ของชีตรายชื่อแขก (คนละไฟล์กับชีตคำตอบ)

- ใส่หัวคอลัมน์ว่า `IG/FB` ในแถวที่ 1 จะอยู่คอลัมน์ไหนก็ได้ ช่องละ 1 ชื่อ ไม่ต้องใส่ @
- ตั้งค่าใน Apps Script → **Project Settings → Script Properties**: `GUEST_SHEET_ID` = ID ของชีตรายชื่อแขก
  (repo นี้เป็นสาธารณะ อย่าใส่ ID หรือชื่อแขกลงในโค้ด)
- บัญชีที่ deploy สคริปต์ต้องเปิดชีตรายชื่อแขกได้
- แก้ชื่อในชีตแล้วอาจใช้เวลาถึง 5 นาทีกว่าจะขึ้นบนเว็บ

แขกยังพิมพ์ชื่อเองได้อิสระ — รายชื่อเป็นแค่ตัวช่วย ไม่ได้บังคับว่าต้องอยู่ในลิสต์

หมายเหตุ:
- ถ้ายังไม่ได้ใส่ `RSVP_ENDPOINT` ฟอร์มจะขึ้นว่ายังไม่ได้เชื่อม Google Sheet และไม่ส่งอะไร
- ฟอร์มส่งแบบ `no-cors` จึงอ่านคำตอบจากเซิร์ฟเวอร์ไม่ได้ — ถ้า fetch สำเร็จจะถือว่าส่งแล้ว
- แขกกด "แก้ไขคำตอบ" แล้วส่งใหม่ได้ จะได้แถวใหม่ ให้ดูแถวล่าสุดของชื่อนั้น
- ถ้าแก้โค้ด Apps Script ภายหลัง ต้อง Deploy → **Manage deployments → Edit → New version** URL เดิมถึงจะอัปเดต

## รันดูในเครื่อง

ต้องเสิร์ฟผ่าน http (เปิดจาก `file://` ฟอนต์/SVG บาง browser จะบล็อก):

```bash
python3 -m http.server 4321
# เปิด http://localhost:4321
```

## Deploy ขึ้น Vercel

เป็น static site ล้วน — ไม่ต้องตั้ง framework, build command หรือ output directory

### วิธีที่ 1 — ผูกกับ GitHub (แนะนำ: push แล้ว deploy อัตโนมัติ)

1. push โค้ดขึ้น repo นี้ (`git push origin main`)
2. เข้า https://vercel.com/new → **Import Git Repository** → เลือก `nj-s-wedding`
3. ตั้งค่า:
   - Framework Preset: **Other**
   - Root Directory: `./`
   - Build Command: *(เว้นว่าง)*
   - Output Directory: *(เว้นว่าง)*
4. กด **Deploy** — หลังจากนี้ทุก push ที่ `main` จะ deploy production ให้เอง และ branch อื่นได้ preview URL

### วิธีที่ 2 — Vercel CLI

```bash
npm i -g vercel      # หรือใช้ npx vercel
vercel login
vercel               # deploy เป็น preview
vercel --prod        # deploy ขึ้น production
```

### โดเมนของตัวเอง

Project → **Settings → Domains** → Add เช่น `naneen-jamejame.com`
แล้วชี้ DNS ตามที่ Vercel แจ้ง (A record `76.76.21.21` หรือ CNAME ไป `cname.vercel-dns.com`)

## หมายเหตุทางเทคนิค

- ฟอนต์ **Gluten** (หัวข้อ), **Mali** (ไทย/เนื้อหา), **Gochi Hand** (โน้ตลายมือ) โหลดจาก Google Fonts
- ลายประดับ (ประกาย, หัวใจ, เส้นวน, ขอบกระดาษฉีก, สีหัวใจ dress code) เป็น inline SVG ใน `index.html`
- สีทั้งชุดเป็น CSS custom properties ใน `:root` ของ `styles.css`
