import { Layout } from "@/components/Layout";
import { games } from "@/data/catalog";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { Gamepad2 } from "lucide-react";

const Topup = () => {
  const { add } = useCart();
  const [selected, setSelected] = useState(games[0].id);
  const game = games.find((g) => g.id === selected)!;

  return (
    <Layout>
      <section className="container py-12">
        <div className="text-center mb-10">
          <Badge className="bg-primary/15 text-primary border-gold mb-3">เติมเงินเกม</Badge>
          <h1 className="font-display text-4xl md:text-5xl font-bold text-gradient-gold mb-3">เติมเกมออนไลน์</h1>
          <p className="text-muted-foreground">รองรับเกมยอดนิยม • รับไอเทมทันทีในเกม</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Game list */}
          <aside className="card-luxe p-3 h-fit lg:sticky lg:top-20">
            <div className="grid grid-cols-3 lg:grid-cols-1 gap-2">
              {games.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setSelected(g.id)}
                  className={`flex items-center gap-3 rounded-lg p-3 text-left transition-smooth ${
                    selected === g.id ? "bg-gradient-gold-soft border border-primary glow-gold-sm" : "hover:bg-primary/10 border border-transparent"
                  }`}
                >
                  <div className="text-3xl">{g.image}</div>
                  <div className="hidden lg:block">
                    <div className="font-semibold text-sm">{g.name}</div>
                  </div>
                </button>
              ))}
            </div>
          </aside>

          {/* Packages */}
          <div className="card-luxe p-6 md:p-8">
            <div className="flex items-center gap-4 mb-6 pb-6 border-b border-gold/30">
              <div className="text-5xl">{game.image}</div>
              <div>
                <h2 className="font-display text-2xl md:text-3xl font-bold text-foreground">{game.name}</h2>
                <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1"><Gamepad2 className="h-3 w-3" /> เลือกแพ็คเกจที่ต้องการ</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {game.packages.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-gold bg-card/40 p-4 transition-smooth hover:border-primary hover:glow-gold-sm">
                  <div>
                    <div className="font-semibold text-foreground">{p.label}</div>
                    <div className="text-2xl font-bold text-gradient-gold mt-1">฿{p.price}</div>
                  </div>
                  <Button variant="gold" size="sm" onClick={() => add({ id: `${game.id}-${p.id}`, name: `${game.name} - ${p.label}`, price: p.price, type: "topup" })}>
                    เพิ่ม
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};
export default Topup;
