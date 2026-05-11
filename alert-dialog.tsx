import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";
import { toast } from "sonner";

type Item = {
  id: string;
  name: string;
  rarity: string;
  value: number;
  chance: number;
};

type SpinResult = {
  pull_id: string;
  item_id: string;
  item_name: string;
  item_rarity: string;
  prize_value: number;
  image_url: string | null;
  delivered_pin: string | null;
  delivered_serial: string | null;
};

const COLORS = [
  "hsl(45 100% 55%)",
  "hsl(280 70% 55%)",
  "hsl(200 80% 55%)",
  "hsl(150 70% 50%)",
  "hsl(15 85% 55%)",
  "hsl(330 75% 60%)",
  "hsl(60 90% 55%)",
  "hsl(240 70% 60%)",
];

interface Props {
  items: Item[];
  cost: number;
  balance: number;
  onSpin: () => Promise<SpinResult | null>;
  onResult: () => void;
}

export const LuckyWheel = ({ items, cost, balance, onSpin, onResult }: Props) => {
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<SpinResult | null>(null);
  const wheelRef = useRef<SVGGElement>(null);

  if (items.length === 0) {
    return (
      <div className="card-luxe p-8 text-center text-muted-foreground">
        ยังไม่มีรางวัลในกล่องนี้
      </div>
    );
  }

  const total = items.reduce((s, i) => s + Number(i.chance || 0), 0) || 1;
  let acc = 0;
  const slices = items.map((it, idx) => {
    const start = (acc / total) * 360;
    acc += Number(it.chance);
    const end = (acc / total) * 360;
    const mid = (start + end) / 2;
    const large = end - start > 180 ? 1 : 0;
    const r = 140;
    const cx = 150;
    const cy = 150;
    const sx = cx + r * Math.cos((Math.PI * (start - 90)) / 180);
    const sy = cy + r * Math.sin((Math.PI * (start - 90)) / 180);
    const ex = cx + r * Math.cos((Math.PI * (end - 90)) / 180);
    const ey = cy + r * Math.sin((Math.PI * (end - 90)) / 180);
    const lx = cx + 90 * Math.cos((Math.PI * (mid - 90)) / 180);
    const ly = cy + 90 * Math.sin((Math.PI * (mid - 90)) / 180);
    return {
      it,
      d: `M${cx},${cy} L${sx},${sy} A${r},${r} 0 ${large} 1 ${ex},${ey} Z`,
      color: COLORS[idx % COLORS.length],
      lx,
      ly,
      mid,
    };
  });

  const spin = async () => {
    if (balance < cost) {
      toast.error("เครดิตไม่พอ");
      return;
    }
    setSpinning(true);
    setResult(null);
    const r = await onSpin();
    if (!r) {
      setSpinning(false);
      return;
    }
    // find slice for this item
    const idx = items.findIndex((i) => i.id === r.item_id);
    const slice = slices[idx >= 0 ? idx : 0];
    const target = 360 - slice.mid; // pointer at top, rotate so mid aligns
    const spins = 6 * 360;
    const final = rotation - (rotation % 360) + spins + target;
    setRotation(final);
    setTimeout(() => {
      setResult(r);
      setSpinning(false);
      onResult();
      toast.success(`ได้: ${r.item_name}`, {
        description: r.delivered_pin
          ? `🎫 รหัส: ${r.delivered_pin}`
          : `มูลค่า ฿${Number(r.prize_value).toLocaleString()}`,
      });
    }, 4200);
  };

  return (
    <div className="card-luxe p-6 md:p-10 text-center relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-radial-gold opacity-30" />
      <div className="relative">
        <div className="relative mx-auto w-[300px] h-[300px] md:w-[360px] md:h-[360px] mb-6">
          {/* pointer */}
          <div className="absolute left-1/2 -translate-x-1/2 -top-2 z-10">
            <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-t-[24px] border-t-primary drop-shadow-[0_0_8px_hsl(48_100%_60%/0.8)]" />
          </div>
          <svg viewBox="0 0 300 300" className="w-full h-full drop-shadow-[0_0_30px_hsl(48_100%_60%/0.5)]">
            <g
              ref={wheelRef}
              style={{
                transform: `rotate(${rotation}deg)`,
                transformOrigin: "150px 150px",
                transition: spinning ? "transform 4s cubic-bezier(0.17, 0.67, 0.16, 0.99)" : "none",
              }}
            >
              {slices.map((s, i) => (
                <g key={i}>
                  <path d={s.d} fill={s.color} stroke="hsl(48 100% 60%)" strokeWidth="2" />
                  <text
                    x={s.lx}
                    y={s.ly}
                    fill="white"
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    transform={`rotate(${s.mid}, ${s.lx}, ${s.ly})`}
                  >
                    {s.it.name.length > 12 ? s.it.name.slice(0, 11) + "…" : s.it.name}
                  </text>
                </g>
              ))}
              <circle cx="150" cy="150" r="20" fill="hsl(48 100% 50%)" stroke="hsl(48 100% 70%)" strokeWidth="3" />
            </g>
          </svg>
        </div>

        {result && !spinning && (
          <div className="animate-scale-in mb-4 inline-block rounded-xl bg-background/80 backdrop-blur px-6 py-3 border border-gold/40">
            <div className="text-xs uppercase text-primary">{result.item_rarity}</div>
            <div className="font-display text-xl font-bold text-gradient-gold">{result.item_name}</div>
            {result.delivered_pin && (
              <div className="font-mono text-sm mt-2">🎫 {result.delivered_pin}</div>
            )}
          </div>
        )}

        <div>
          <Button variant="gold" size="xl" onClick={spin} disabled={spinning} className="min-w-[240px]">
            {spinning ? (
              <><Loader2 className="h-5 w-5 animate-spin" /> กำลังหมุน...</>
            ) : (
              <><Sparkles className="h-5 w-5" /> หมุน {cost} เครดิต</>
            )}
          </Button>
          <p className="text-xs text-muted-foreground mt-3">เครดิตคงเหลือ: {balance.toLocaleString()}</p>
        </div>
      </div>
    </div>
  );
};
