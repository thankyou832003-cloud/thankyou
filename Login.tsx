import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Layout } from "@/components/Layout";
import { ServiceBanner } from "@/components/ServiceBanner";
import heroBg from "@/assets/hero-bg.jpg";
import { Crown, Shield, Zap, Clock, Award, Wallet as WalletIcon, LogIn } from "lucide-react";
import { useWallet } from "@/context/WalletContext";
import { useAuth } from "@/context/AuthContext";

const features = [
  { icon: Zap, title: "ส่งรหัสทันที", desc: "ระบบอัตโนมัติ 24/7 ไม่ต้องรอแอดมิน" },
  { icon: Shield, title: "ปลอดภัย PDPA", desc: "เข้ารหัสข้อมูลทุกธุรกรรม" },
  { icon: Clock, title: "เปิด 24 ชั่วโมง", desc: "ซื้อได้ทุกที่ ทุกเวลา" },
  { icon: Award, title: "ราคาถูกที่สุด", desc: "การันตีถูกที่สุดในไทย" },
];

const Home = () => {
  const { user } = useAuth();
  const { balance } = useWallet();

  return (
    <Layout>
      {/* Hero with Service Banner */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <img src={heroBg} alt="" width={1920} height={1080} className="h-full w-full object-cover opacity-50" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/70 to-background" />
        </div>

        <div className="container py-10 md:py-20">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold bg-card/60 backdrop-blur-md px-3 py-1 mb-4 animate-float-up">
              <Crown className="h-3.5 w-3.5 text-primary" />
              <span className="text-[11px] font-medium text-primary">ศูนย์รวมบัตรเงินสด อันดับ 1</span>
            </div>
            <h1 className="font-display text-4xl md:text-6xl font-bold mb-2 animate-float-up text-gradient-gold">
              GOLD PAY
            </h1>
            <p className="text-sm md:text-base text-muted-foreground">
              บัตรทรู • เติมเกม • ลุ้นรางวัลใหญ่
            </p>
          </div>

          {/* Service Banner — replaces previous hero header */}
          <div className="max-w-5xl mx-auto animate-float-up">
            <ServiceBanner />
          </div>

          {/* Credit + actions (logged-in only) */}
          {user && (
            <div className="max-w-md mx-auto mt-6">
              <div className="rounded-xl border border-gold bg-card/60 backdrop-blur-md px-4 py-3 text-center">
                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">ยอดเครดิตของคุณ</div>
                <div className="text-xl md:text-2xl font-bold text-gradient-gold">
                  {balance.toLocaleString()} <span className="text-sm font-medium text-muted-foreground">เครดิต</span>
                </div>
              </div>
              <div className="flex justify-center mt-3">
                <Link to="/wallet">
                  <Button variant="gold" size="sm">
                    <WalletIcon className="h-4 w-4" /> ฝาก/ถอน
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {!user && (
            <div className="flex justify-center gap-2 mt-6">
              <Link to="/login">
                <Button variant="gold" size="lg">
                  <LogIn className="h-4 w-4" /> เข้าสู่ระบบ / สมัครสมาชิก
                </Button>
              </Link>
            </div>
          )}

          <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 max-w-4xl mx-auto">
            {features.map((f, i) => (
              <div key={i} className="card-luxe p-4 md:p-6 text-center animate-float-up">
                <f.icon className="h-7 w-7 md:h-8 md:w-8 mx-auto text-primary mb-2" />
                <h3 className="font-bold text-sm md:text-base text-foreground">{f.title}</h3>
                <p className="text-xs text-muted-foreground mt-1">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      {!user && (
        <section className="container py-16">
          <div className="card-luxe p-8 md:p-14 text-center relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-gold-soft" />
            <div className="relative">
              <Crown className="h-12 w-12 mx-auto text-primary mb-4 animate-pulse-gold rounded-full" />
              <h2 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-4">
                พร้อมเริ่มต้นรับเครดิตฟรี
              </h2>
              <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                สมัครผ่าน LINE / Facebook / Google รับเครดิตฟรีทันที 50 เครดิต ใช้สุ่มของรางวัลได้เลย
              </p>
              <Link to="/login">
                <Button variant="gold" size="xl">
                  สมัคร / เข้าสู่ระบบ
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}
    </Layout>
  );
};

export default Home;
