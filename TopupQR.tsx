import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import trueImg from "@/assets/service-truemoney.png";
import gameImg from "@/assets/service-game.png";
import lotteryImg from "@/assets/service-lottery.png";

type Service = {
  to: string;
  title: string;
  subtitle: string;
  image: string;
};

const services: Service[] = [
  { to: "/vouchers", title: "บัตรทรูมันนี่", subtitle: "ซื้อง่าย ได้รหัสทันที", image: trueImg },
  { to: "/game", title: "เติมเกม", subtitle: "เติมไว ปลอดภัย 24 ชม.", image: gameImg },
  { to: "/lottery", title: "หวย&ลุ้นรางวัล", subtitle: "แทงหวยลุ้นรางวัล", image: lotteryImg },
];

export const ServiceBanner = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleClick = (to: string) => {
    if (!user) {
      toast.error("กรุณาเข้าสู่ระบบก่อนใช้บริการ");
      navigate("/login");
      return;
    }
    navigate(to);
  };

  return (
    <div className="grid gap-2 sm:gap-4 grid-cols-3 w-full">
      {services.map((s, index) => (
        <button
          key={s.to}
          onClick={() => handleClick(s.to)}
          aria-label={s.title}
          className="group relative flex flex-col w-full overflow-hidden rounded-xl sm:rounded-2xl border-2 border-primary/40 bg-gradient-to-br from-card via-card/80 to-background transition-all duration-300 hover:scale-[1.04] hover:border-primary hover:shadow-[0_0_40px_hsl(48_100%_60%/0.65)] active:scale-[0.98]"
          style={{
            boxShadow:
              "inset 0 1px 0 hsl(48 100% 70% / 0.25), inset 0 -8px 20px hsl(240 60% 2% / 0.6), 0 10px 30px -10px hsl(45 80% 50% / 0.45)",
          }}
        >
          {/* Image area — square, image fills to corners */}
          <div className="relative aspect-square w-full overflow-hidden">
            <div className="absolute inset-0 bg-gradient-radial from-primary/25 via-primary/5 to-transparent" />
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-tr from-transparent via-primary/20 to-transparent" />
            <img
              src={s.image}
              alt={s.title}
              className={`absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-110 ${
                index === 0 ? "object-cover" : "object-contain"
              }`}
              style={{
                filter: "drop-shadow(0 6px 10px hsl(240 60% 2% / 0.55)) drop-shadow(0 0 18px hsl(48 100% 60% / 0.35))",
              }}
            />
            <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-primary-glow/20" />
          </div>

          {/* Text area — centered, consistent layout */}
          <div className="flex flex-col items-center justify-center text-center px-1.5 py-2 sm:px-3 sm:py-3 bg-gradient-to-b from-background/40 to-background/80 border-t border-primary/30 min-h-[58px] sm:min-h-[72px]">
            <div className="font-display font-bold text-[12px] sm:text-base leading-tight text-gradient-gold">
              {s.title}
            </div>
            <div className="text-[9px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">{s.subtitle}</div>
          </div>
        </button>
      ))}
    </div>
  );
};
