# investment-portfolio-tracker
 An investment portfolio tracker is a website designed to monitor your investment portfolio. It allows you to import trading statistics—such as P&amp;L data—from MT5, display detailed portfolio information, and compile statistics into a personalized dashboard.

## ใช้งาน

ต้องมี Node.js 22 ขึ้นไป

```bash
cd frontend
npm install
npm run dev
```

เปิด http://localhost:5173 แล้วเลือกไฟล์รายงานจาก MT5 (แท็บ History > คลิกขวา > Report > HTML หรือ Open XML) หรือกดลองด้วยข้อมูลตัวอย่าง ไฟล์ถูกอ่านในเบราว์เซอร์เท่านั้น ไม่ถูกส่งไปไหน

รันเทสต์ด้วย `npm test` และ build ด้วย `npm run build`

## สถานะ

- [x] อ่านรายงาน MT5 (HTML, XLSX)
- [x] กำไรสุทธิ, win rate, profit factor, max drawdown
- [x] กราฟกำไรสะสมและตารางออเดอร์
- [ ] ทดสอบกับรายงานจริงจากโบรกเกอร์
- [ ] กรองตามช่วงเวลาและ symbol
- [ ] เก็บประวัติถาวร (backend)

## บันทึกการตั้งโปรเจกต์

เริ่มสร้าง 
 1. เข้า Git bash ต้องอยู่ใน path ~/investment-portfolio-tracker (main) >> cd ~/investment-portfolio-tracker
 2. สร้าง Folder mkdir frontend backend docs
 3. เช็ค>> ls
 4. Git ไม่track folder เปล่าดังนั้นถ้า frontend, backend, docs ว่างเปล่า Git จะไม่เอา folder พวกนี้ขึ้น GitHub ให้สร้าง .gitkeep
 5. ทำการ >> touch frontend/.gitkeep backend/.gitkeep docs/.gitkeep
 6. git status
 7. git add .
 8. git commit -m "chore: add project structure"
 9. git push origin main
 10. code . จะเด้งไป VS code โฟลเดอร์ที่เราเรียกคำสั่งจาก Gitbash
