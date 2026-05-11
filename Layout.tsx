import { Crown, Mail, MessageCircle, Shield } from "lucide-react";
import { Link } from "react-router-dom";

export const Footer = () => (
  <footer className="mt-24 border-t border-gold bg-card/40 backdrop-blur-sm">
    <div className="container py-12 grid gap-8 md:grid-cols-4">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Crown className="h-6 w-6 text-primary" />
          <span className="font-display text-lg font-bold text-gradient-gold">GOLDPAY</span>
        </div>
        <p className="text-sm text-muted-foreground">
          ศูนย์รวมบัตรเงินสด เติมเกม และกิจกรรมสุ่มของรางวัลครบวงจร เปิดบริการ 24 ชั่วโมง
        </p>
      </div>
      <div>
        <h4 className="font-semibold text-primary mb-3">บริการ</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li><Link to="/vouchers" className="hover:text-primary">บัตรทรูมันนี่</Link></li>
          <li><Link to="/topup" className="hover:text-primary">เติมเกมออนไลน์</Link></li>
          <li><Link to="/gacha" className="hover:text-primary">สุ่มกล่องของรางวัล</Link></li>
          <li><Link to="/board" className="hover:text-primary">กระดานเบอร์เงิน</Link></li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold text-primary mb-3">ช่วยเหลือ</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li><Link to="/privacy" className="hover:text-primary">นโยบายความเป็นส่วนตัว</Link></li>
          <li><Link to="/wallet" className="hover:text-primary">เติม/ถอนเงิน</Link></li>
          <li>วิธีการสั่งซื้อ</li>
          <li>ติดต่อทีมงาน</li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold text-primary mb-3">ติดต่อ</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-center gap-2"><MessageCircle className="h-4 w-4" /> LINE: @goldpay</li>
          <li className="flex items-center gap-2"><Mail className="h-4 w-4" /> support@goldpay.app</li>
          <li className="flex items-center gap-2"><Shield className="h-4 w-4" /> ปลอดภัย 100% PDPA</li>
        </ul>
      </div>
    </div>
    <div className="border-t border-gold/40">
      <div className="container py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} GoldPay. All rights reserved.
      </div>
    </div>
  </footer>
);
