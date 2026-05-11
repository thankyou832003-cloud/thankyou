import { Layout } from "@/components/Layout";

const Privacy = () => (
  <Layout>
    <section className="container py-12 max-w-3xl prose prose-invert">
      <h1 className="font-display text-4xl font-bold text-gradient-gold mb-6">นโยบายความเป็นส่วนตัว (PDPA)</h1>
      <p className="text-muted-foreground">ปรับปรุงล่าสุด: 29 เมษายน 2026</p>

      <h2 className="font-display text-2xl text-primary mt-8 mb-3">1. ข้อมูลที่เราเก็บรวบรวม</h2>
      <p className="text-foreground/80">เราเก็บข้อมูลพื้นฐาน เช่น ชื่อ อีเมล รูปโปรไฟล์ และประวัติธุรกรรม เพื่อใช้ในการให้บริการเท่านั้น</p>

      <h2 className="font-display text-2xl text-primary mt-8 mb-3">2. การใช้งานข้อมูล</h2>
      <p className="text-foreground/80">เราใช้ข้อมูลของคุณเพื่อยืนยันตัวตน ดำเนินธุรกรรม ส่งรหัสบัตร และวิเคราะห์ปรับปรุงบริการ ไม่มีการขายข้อมูลให้บุคคลที่สาม</p>

      <h2 className="font-display text-2xl text-primary mt-8 mb-3">3. สิทธิของเจ้าของข้อมูล</h2>
      <p className="text-foreground/80">คุณมีสิทธิขอเข้าถึง แก้ไข ลบ หรือถอนความยินยอมได้ตลอดเวลา ผ่านช่องทาง support@goldpay.app</p>

      <h2 className="font-display text-2xl text-primary mt-8 mb-3">4. ความปลอดภัย</h2>
      <p className="text-foreground/80">ข้อมูลทั้งหมดถูกเข้ารหัสด้วย TLS 1.3 และจัดเก็บในเซิร์ฟเวอร์ที่ผ่านมาตรฐาน ISO 27001</p>
    </section>
  </Layout>
);
export default Privacy;
