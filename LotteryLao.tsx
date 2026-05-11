import { Layout } from "@/components/Layout";
import { useNavigate } from "react-router-dom";
import thaiImg from "@/assets/lottery-thai.png";
import laoImg from "@/assets/lottery-lao.png";
import gachaImg from "@/assets/lottery-gacha.png";
import boardImg from "@/assets/lottery-board.png";

const items = [
  { title: "หวยไทย", image: thaiImg, to: "/lottery/thai" },
  { title: "หวยลาว", image: laoImg, to: "/lottery/lao" },
  { title: "เบอร์เงิน", image: boardImg, to: "/board" },
  { title: "กล่องสุ่ม", image: gachaImg, to: "/gacha" },
];

const Lottery = () => {
  const navigate = useNavigate();
  return (
    <Layout>
      <section className="container py-8 md:py-12">
        <div className="text-center mb-6">
          <h1 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-2">
            หวย &amp; ลุ้นรางวัล
          </h1>
          <p className="text-sm text-muted-foreground">เลือกประเภทที่ต้องการ</p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-2xl mx-auto">
          {items.map((it) => (
            <button
              key={it.title}
              onClick={() => navigate(it.to)}
              className="group relative aspect-square w-full overflow-hidden rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-card via-card/80 to-background transition-all duration-300 hover:scale-[1.04] hover:border-primary hover:shadow-[0_0_40px_hsl(48_100%_60%/0.65)] active:scale-[0.98] flex flex-col items-center justify-center p-3 sm:p-4"
              style={{
                boxShadow:
                  "inset 0 1px 0 hsl(48 100% 70% / 0.25), inset 0 -8px 20px hsl(240 60% 2% / 0.6), 0 10px 30px -10px hsl(45 80% 50% / 0.45)",
              }}
            >
              <div className="absolute inset-0 bg-gradient-radial from-primary/20 via-primary/5 to-transparent" />
              <img
                src={it.image}
                alt={it.title}
                className="relative h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
                style={{
                  filter:
                    "drop-shadow(0 6px 10px hsl(240 60% 2% / 0.55)) drop-shadow(0 0 18px hsl(48 100% 60% / 0.35))",
                }}
              />
            </button>
          ))}
        </div>
      </section>
    </Layout>
  );
};

export default Lottery;
