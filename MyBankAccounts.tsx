import { useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, Crown, MessageCircle, ChevronDown, Sparkles, Gamepad2, Hash } from "lucide-react";
import { cn } from "@/lib/utils";
import lotteryBalls from "@/assets/lottery-balls.png";

type Key = "buy" | "lottery" | null;

export const MobileQuickMenu = () => {
  const [open, setOpen] = useState<Key>(null);

  const toggle = (k: Exclude<Key, null>) => setOpen((p) => (p === k ? null : k));

  const tabBase =
    "shrink-0 inline-flex items-center gap-1 rounded-full border border-gold bg-card/70 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-foreground/90 transition-smooth active:scale-95";
  const tabActive = "bg-gradient-gold text-primary-foreground border-primary glow-gold-sm";

  return (
    <div className="md:hidden sticky top-16 z-40 bg-background/85 backdrop-blur-xl border-b border-gold/40">
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar px-2.5 py-2">
        <button
          onClick={() => toggle("buy")}
          className={cn(tabBase, open === "buy" && tabActive)}
        >
          <ShoppingBag className="h-3.5 w-3.5" /> เริ่มซื้อเลย
          <ChevronDown className={cn("h-3 w-3 transition-transform", open === "buy" && "rotate-180")} />
        </button>
        <button
          onClick={() => toggle("lottery")}
          className={cn(tabBase, open === "lottery" && tabActive)}
        >
          <img src={lotteryBalls} alt="หวย" className="h-4 w-4 object-contain" /> แทงหวย
          <ChevronDown className={cn("h-3 w-3 transition-transform", open === "lottery" && "rotate-180")} />
        </button>
        <Link to="/gacha" className={tabBase}>
          <Crown className="h-3.5 w-3.5" /> สุ่มกล่อง
        </Link>
        <Link to="/contact" className={tabBase}>
          <MessageCircle className="h-3.5 w-3.5" /> ติดต่อทีมงาน
        </Link>
      </div>

      <div
        className={cn(
          "grid transition-all duration-300 ease-out",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        )}
      >
        <div className="overflow-hidden">
          <div className="px-3 pb-3 flex gap-2 flex-wrap">
            {open === "buy" && (
              <>
                <Link
                  to="/vouchers"
                  onClick={() => setOpen(null)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-gold bg-gradient-gold-soft px-4 py-3 text-sm font-semibold text-foreground hover:text-primary transition-smooth active:scale-95"
                >
                  <Sparkles className="h-4 w-4 text-primary" /> บัตรทรู
                </Link>
                <Link
                  to="/topup"
                  onClick={() => setOpen(null)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-gold bg-gradient-gold-soft px-4 py-3 text-sm font-semibold text-foreground hover:text-primary transition-smooth active:scale-95"
                >
                  <Gamepad2 className="h-4 w-4 text-primary" /> เติมเกม
                </Link>
              </>
            )}
            {open === "lottery" && (
              <>
                <Link
                  to="/lottery"
                  onClick={() => setOpen(null)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-gold bg-gradient-gold-soft px-4 py-3 text-sm font-semibold text-foreground hover:text-primary transition-smooth active:scale-95"
                >
                  <img src={lotteryBalls} alt="หวย" className="h-5 w-5 object-contain" /> หวย
                </Link>
                <Link
                  to="/board"
                  onClick={() => setOpen(null)}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-xl border border-gold bg-gradient-gold-soft px-4 py-3 text-sm font-semibold text-foreground hover:text-primary transition-smooth active:scale-95"
                >
                  <Hash className="h-4 w-4 text-primary" /> เบอร์เงิน
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
