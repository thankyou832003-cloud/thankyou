import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Sparkles, Crown, Loader2, Gift, Ticket } from "lucide-react";
import { toast } from "sonner";
import boxImg from "@/assets/mystery-box.png";
import { LuckyWheel } from "@/components/gacha/LuckyWheel";

type Box = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  cost: number;
};

type Item = {
  id: string;
  name: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  value: number;
  chance: number;
  image_url: string | null;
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

type Pull = {
  id: string;
  prize_name: string | null;
  prize_value: number;
  created_at: string;
};

const rarityStyles: Record<string, string> = {
  common: "from-slate-400 to-slate-600",
  rare: "from-sky-400 to-blue-600",
  epic: "from-fuchsia-500 to-purple-700",
  legendary: "from-amber-300 via-yellow-500 to-orange-600",
};

const Gacha = () => {
  const [mode, setMode] = useState<"box" | "wheel">("box");
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [selectedBox, setSelectedBox] = useState<Box | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [balance, setBalance] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SpinResult | null>(null);
  const [history, setHistory] = useState<Pull[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  const loadAll = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "public_list_gacha_boxes" },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      const list = (((data as any)?.boxes ?? []) as Box[]);
      setBoxes(list);
      if (!selectedBox && list.length) setSelectedBox(list[0]);
    } catch (e: any) {
      toast.error("โหลดกล่องสุ่มไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
  };

  const loadItems = async (boxId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "public_list_gacha_items", box_id: boxId },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setItems((((data as any)?.items ?? []) as Item[]));
    } catch {
      setItems([]);
    }
  };

  const loadWallet = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    setUserId(u.user.id);
    const { data: w } = await supabase
      .from("wallets")
      .select("balance")
      .eq("user_id", u.user.id)
      .maybeSingle();
    if (w) setBalance(Number(w.balance));
  };

  const loadHistory = async (uid: string) => {
    const { data } = await supabase
      .from("gacha_pulls")
      .select("id, prize_name, prize_value, created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(10);
    setHistory((data || []) as Pull[]);
  };

  useEffect(() => {
    loadAll();
    loadWallet();
  }, []);

  useEffect(() => {
    if (selectedBox) loadItems(selectedBox.id);
  }, [selectedBox]);

  useEffect(() => {
    if (userId) loadHistory(userId);
  }, [userId, result]);

  const performSpin = async (): Promise<SpinResult | null> => {
    if (!selectedBox) return null;
    if (!userId) {
      toast.error("กรุณาเข้าสู่ระบบ");
      return null;
    }
    if (balance < selectedBox.cost) {
      toast.error("เครดิตไม่พอ", { description: "กรุณาเติมเงินก่อนสุ่ม" });
      return null;
    }
    const { data, error } = await supabase.rpc("spin_gacha_box", {
      _box_id: selectedBox.id,
    });
    if (error) {
      toast.error(error.message);
      return null;
    }
    const r = (data as SpinResult[])?.[0];
    return r || null;
  };

  const spinBox = async () => {
    setSpinning(true);
    setResult(null);
    const r = await performSpin();
    if (!r) {
      setSpinning(false);
      return;
    }
    // Suspense delay
    await new Promise((res) => setTimeout(res, 1800));
    setResult(r);
    setSpinning(false);
    loadWallet();
    toast.success(`ได้: ${r.item_name}`, {
      description: r.delivered_pin ? `🎫 รหัส: ${r.delivered_pin}` : `Rarity: ${r.item_rarity}`,
    });
  };

  if (!selectedBox) {
    return (
      <Layout>
        <section className="container py-12 text-center">
          <p className="text-muted-foreground">ยังไม่มีกล่องสุ่มให้เล่น</p>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="container py-12">
        <div className="text-center mb-8">
          <h1 className="font-display text-4xl md:text-5xl font-bold text-gradient-gold mb-3">
            <Crown className="inline h-9 w-9 mr-2" />
            {mode === "box" ? "กล่องสุ่มทองคำ" : "วงล้อหมุนทองคำ"}
          </h1>
          <p className="text-muted-foreground">
            ใช้ {selectedBox.cost} เครดิต · ลุ้นรางวัลมูลค่าสูง
          </p>

          {/* Mode toggle */}
          <div className="inline-flex mt-4 rounded-full border border-gold/40 p-1 bg-card/40">
            <button
              onClick={() => setMode("box")}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-smooth ${
                mode === "box" ? "bg-gradient-gold text-primary-foreground" : "text-foreground"
              }`}
            >
              <Gift className="h-4 w-4 inline mr-1" /> กล่องสุ่ม
            </button>
            <button
              onClick={() => setMode("wheel")}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition-smooth ${
                mode === "wheel" ? "bg-gradient-gold text-primary-foreground" : "text-foreground"
              }`}
            >
              <Sparkles className="h-4 w-4 inline mr-1" /> วงล้อหมุน
            </button>
          </div>
        </div>

        {/* Box selector */}
        {boxes.length > 1 && (
          <div className="flex gap-2 flex-wrap justify-center mb-6">
            {boxes.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setSelectedBox(b);
                  setResult(null);
                }}
                className={`rounded-lg border px-4 py-2 text-sm transition-smooth ${
                  selectedBox.id === b.id
                    ? "border-gold bg-gradient-gold/20 text-primary"
                    : "border-gold/30 hover:border-gold/60"
                }`}
              >
                {b.name} · {b.cost}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main */}
          {mode === "box" ? (
            <div className="card-luxe p-8 md:p-12 text-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-radial-gold opacity-50" />
              <div className="relative">
                <div
                  className={`mx-auto w-64 h-64 md:w-80 md:h-80 mb-6 ${
                    spinning ? "animate-spin-slow" : "animate-box-float"
                  }`}
                >
                  <img
                    src={boxImg}
                    alt={selectedBox.name}
                    loading="lazy"
                    className="h-full w-full object-contain"
                  />
                </div>

                {result && !spinning && (
                  <div className="animate-scale-in mb-6">
                    <div
                      className={`inline-block rounded-2xl bg-gradient-to-br ${
                        rarityStyles[result.item_rarity] || rarityStyles.common
                      } p-1`}
                    >
                      <div className="rounded-xl bg-background/80 backdrop-blur px-8 py-4">
                        <div className="text-xs uppercase tracking-widest text-primary mb-1">
                          {result.item_rarity}
                        </div>
                        <div className="font-display text-2xl md:text-3xl font-bold text-gradient-gold">
                          {result.item_name}
                        </div>
                        <div className="text-sm text-muted-foreground mt-1">
                          มูลค่า ฿{Number(result.prize_value).toLocaleString()}
                        </div>
                        {result.delivered_pin && (
                          <div className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-left">
                            <div className="text-xs text-primary flex items-center gap-1">
                              <Ticket className="h-3 w-3" /> รหัสบัตร
                            </div>
                            <div className="font-mono text-sm">{result.delivered_pin}</div>
                            {result.delivered_serial && (
                              <div className="text-xs text-muted-foreground">
                                S/N: {result.delivered_serial}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  variant="gold"
                  size="xl"
                  onClick={spinBox}
                  disabled={spinning}
                  className="min-w-[240px]"
                >
                  {spinning ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" /> กำลังสุ่ม...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" /> สุ่ม {selectedBox.cost} เครดิต
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground mt-3">
                  เครดิตคงเหลือ: {balance.toLocaleString()}
                </p>
              </div>
            </div>
          ) : (
            <LuckyWheel
              items={items}
              cost={selectedBox.cost}
              balance={balance}
              onSpin={performSpin}
              onResult={() => loadWallet()}
            />
          )}

          {/* Sidebar */}
          <div className="space-y-4">
            <div className="card-luxe p-5">
              <h3 className="font-bold text-primary mb-3">อัตราการออก</h3>
              {items.length === 0 ? (
                <p className="text-xs text-muted-foreground">ยังไม่มีรางวัลในกล่องนี้</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {items.map((it) => (
                    <li key={it.id} className="flex justify-between items-center">
                      <span className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full bg-gradient-to-br ${
                            rarityStyles[it.rarity]
                          }`}
                        />
                        {it.name}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        {Number(it.chance).toFixed(2)}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card-luxe p-5">
              <h3 className="font-bold text-primary mb-3">ประวัติการสุ่ม</h3>
              {history.length === 0 ? (
                <p className="text-xs text-muted-foreground">ยังไม่มีประวัติ</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {history.map((h) => (
                    <li key={h.id} className="flex justify-between text-foreground/80">
                      <span className="truncate">{h.prize_name || "—"}</span>
                      <span className="text-xs text-muted-foreground">
                        ฿{Number(h.prize_value).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
};
export default Gacha;
