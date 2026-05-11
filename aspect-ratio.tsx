import { useEffect, useMemo, useState } from "react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Menu, Trash2, Send, Sparkles, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { useWallet } from "@/context/WalletContext";
import {
  BET_LABEL, BET_DIGITS, LOTTERY_LABEL, DEFAULT_RATES,
  type BetType, type LotteryType, type PayoutRates,
} from "@/lib/lottery";

type Round = {
  id: string; lottery_type: LotteryType; draw_date: string;
  close_at: string | null; status: string;
  result_3top: string | null; result_2bottom: string | null;
  payout_rates: PayoutRates; settled_at: string | null;
};
type Blocked = { number: string; bet_type: BetType; custom_payout_rate: number | null; is_closed: boolean };
type SlipItem = { number: string; bet_type: BetType; amount: number; rate: number; closed?: boolean };
type Ticket = {
  id: string; total_amount: number; total_payout: number; status: string;
  created_at: string; round_id: string;
  items: { number: string; bet_type: BetType; amount: number; payout_rate: number; is_winner: boolean; payout_amount: number }[];
};

export default function LotteryPage({ type }: { type: LotteryType }) {
  const { user } = useAuth();
  const { balance, refresh } = useWallet();
  const [round, setRound] = useState<Round | null>(null);
  const [blocked, setBlocked] = useState<Blocked[]>([]);
  const [bet, setBet] = useState<BetType>("2top");
  const [num, setNum] = useState("");
  const [amt, setAmt] = useState<number | "">("");
  const [slip, setSlip] = useState<SlipItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const loadRound = async () => {
    const { data } = await supabase
      .from("lottery_rounds")
      .select("*")
      .eq("lottery_type", type)
      .order("draw_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    setRound(data as any);
    if (data) {
      const { data: bn } = await supabase
        .from("lottery_blocked_numbers")
        .select("number,bet_type,custom_payout_rate,is_closed")
        .eq("round_id", (data as any).id);
      setBlocked((bn ?? []) as any);
    }
  };
  useEffect(() => { loadRound(); }, [type]);

  const rates: PayoutRates = useMemo(
    () => ({ ...DEFAULT_RATES, ...((round?.payout_rates as any) || {}) }),
    [round]
  );

  const findBlock = (n: string, bt: BetType) =>
    blocked.find((b) => b.number === n && b.bet_type === bt);

  const addToSlip = () => {
    const digits = BET_DIGITS[bet];
    if (num.length !== digits || !/^\d+$/.test(num)) {
      toast.error(`กรอกเลข ${digits} หลัก`);
      return;
    }
    const a = Number(amt);
    if (!a || a < 1) { toast.error("กรอกจำนวนเงินขั้นต่ำ 1"); return; }
    const b = findBlock(num, bet);
    if (b?.is_closed) { toast.error(`เลข ${num} (${BET_LABEL[bet]}) ปิดรับ`); return; }
    const rate = b?.custom_payout_rate ?? rates[bet];
    setSlip((s) => [...s, { number: num, bet_type: bet, amount: a, rate }]);
    setNum(""); setAmt("");
  };

  const total = slip.reduce((s, i) => s + i.amount, 0);

  const submit = async () => {
    if (!user) { toast.error("กรุณาเข้าสู่ระบบ"); return; }
    if (!round) { toast.error("ยังไม่มีงวดเปิดรับ"); return; }
    if (!slip.length) { toast.error("ยังไม่มีรายการ"); return; }
    if (balance < total) { toast.error("เครดิตไม่พอ กรุณาเติมเงิน"); return; }
    setSubmitting(true);
    const { error } = await supabase.rpc("place_lottery_bet", {
      _round_id: round.id,
      _items: slip.map((i) => ({ number: i.number, bet_type: i.bet_type, amount: i.amount })),
    });
    setSubmitting(false);
    if (error) { toast.error("ส่งโพยไม่สำเร็จ", { description: error.message }); return; }
    toast.success("ส่งโพยสำเร็จ!");
    setSlip([]);
    refresh();
  };

  return (
    <Layout>
      <section className="container py-6 md:py-8 max-w-6xl">
        <div className="flex items-center justify-between mb-4 md:mb-6">
          <div>
            <h1 className="font-display text-2xl md:text-4xl font-bold text-gradient-gold">
              คีย์โพย {LOTTERY_LABEL[type]}
            </h1>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">
              {round ? `งวด ${new Date(round.draw_date).toLocaleDateString("th-TH")}` : "ยังไม่มีงวดเปิดรับ"}
              {round?.status && ` • สถานะ: ${round.status === "open" ? "เปิดรับ" : "ปิดรับ"}`}
            </p>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="border-primary/40">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader><SheetTitle className="text-gradient-gold">เมนู {LOTTERY_LABEL[type]}</SheetTitle></SheetHeader>
              <Tabs defaultValue="results" className="mt-4">
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="results">ผลรางวัล</TabsTrigger>
                  <TabsTrigger value="mine">โพยของฉัน</TabsTrigger>
                </TabsList>
                <TabsContent value="results" className="mt-4">
                  <ResultsList type={type} />
                </TabsContent>
                <TabsContent value="mine" className="mt-4">
                  <MyTickets type={type} />
                </TabsContent>
              </Tabs>
            </SheetContent>
          </Sheet>
        </div>

        <div className="grid gap-4 md:gap-6 md:grid-cols-[1fr_360px]">
          {/* Bet form */}
          <div className="card-luxe p-4 md:p-6 space-y-4">
            <div>
              <label className="text-xs text-muted-foreground">ประเภท</label>
              <div className="grid grid-cols-3 gap-2 mt-2">
                {(Object.keys(BET_LABEL) as BetType[]).map((b) => (
                  <button
                    key={b}
                    onClick={() => { setBet(b); setNum(""); }}
                    className={`rounded-lg border-2 px-2 py-2 text-xs md:text-sm font-bold transition ${
                      bet === b
                        ? "border-primary bg-gradient-gold text-primary-foreground"
                        : "border-primary/30 hover:border-primary/60"
                    }`}
                  >
                    {BET_LABEL[b]}
                    <div className="text-[10px] opacity-80 mt-0.5">จ่าย {rates[b]}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground">เลข ({BET_DIGITS[bet]} หลัก)</label>
                <Input
                  inputMode="numeric"
                  maxLength={BET_DIGITS[bet]}
                  value={num}
                  onChange={(e) => setNum(e.target.value.replace(/\D/g, ""))}
                  placeholder={"0".repeat(BET_DIGITS[bet])}
                  className="text-center text-2xl tracking-[0.4em] font-bold mt-1"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">จำนวนเงิน</label>
                <Input
                  inputMode="numeric"
                  value={amt}
                  onChange={(e) => setAmt(e.target.value === "" ? "" : Number(e.target.value.replace(/\D/g, "")))}
                  placeholder="บาท"
                  className="text-center text-xl font-bold mt-1"
                />
              </div>
            </div>

            {num.length === BET_DIGITS[bet] && (() => {
              const b = findBlock(num, bet);
              if (!b) return null;
              return (
                <div className="flex items-center gap-2 rounded-lg bg-destructive/15 border border-destructive/40 p-2 text-xs">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  {b.is_closed
                    ? <span>เลข <b>{num}</b> ปิดรับ</span>
                    : <span>เลข <b>{num}</b> อั้น — จ่าย <b>{b.custom_payout_rate}</b> บาท</span>}
                </div>
              );
            })()}

            <Button variant="gold" className="w-full" onClick={addToSlip}>
              <Sparkles className="h-4 w-4" /> เพิ่มลงบิล
            </Button>
          </div>

          {/* Slip */}
          <div className="card-luxe p-4 md:p-6 h-fit">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-gradient-gold">บิลปัจจุบัน</h3>
              <Badge variant="outline">{slip.length} รายการ</Badge>
            </div>
            {slip.length === 0 ? (
              <p className="text-xs text-muted-foreground py-6 text-center">ยังไม่มีรายการ</p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto">
                {slip.map((s, i) => (
                  <li key={i} className="flex items-center gap-2 rounded-lg bg-card/60 border border-primary/20 p-2 text-sm">
                    <div className="font-mono font-bold text-base text-primary">{s.number}</div>
                    <div className="flex-1 text-xs text-muted-foreground">
                      {BET_LABEL[s.bet_type]} • จ่าย {s.rate}
                    </div>
                    <div className="font-bold">{s.amount}฿</div>
                    <button onClick={() => setSlip((arr) => arr.filter((_, j) => j !== i))} className="text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-primary/20 mt-3 pt-3 space-y-1 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">รวมยอดแทง</span><b>{total.toLocaleString()}฿</b></div>
              <div className="flex justify-between"><span className="text-muted-foreground">เครดิตคงเหลือ</span><b className="text-primary">{balance.toLocaleString()}฿</b></div>
            </div>
            <Button
              variant="gold"
              className="w-full mt-3"
              disabled={submitting || !slip.length || !round || round.status !== "open"}
              onClick={submit}
            >
              <Send className="h-4 w-4" /> ส่งโพย
            </Button>
          </div>
        </div>
      </section>
    </Layout>
  );
}

function ResultsList({ type }: { type: LotteryType }) {
  const [rows, setRows] = useState<Round[]>([]);
  useEffect(() => {
    supabase.from("lottery_rounds").select("*")
      .eq("lottery_type", type).eq("status", "settled")
      .order("settled_at", { ascending: false }).limit(20)
      .then(({ data }) => setRows((data ?? []) as any));
  }, [type]);
  if (!rows.length) return <p className="text-xs text-muted-foreground text-center py-6">ยังไม่มีผลรางวัล</p>;
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.id} className="rounded-lg bg-card/60 border border-primary/20 p-3">
          <div className="text-xs text-muted-foreground">
            งวด {new Date(r.draw_date).toLocaleDateString("th-TH")}
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <div className="text-center">
              <div className="text-[10px] text-muted-foreground">3 ตัวบน</div>
              <div className="font-display text-2xl font-bold text-gradient-gold">{r.result_3top ?? "-"}</div>
            </div>
            <div className="text-center">
              <div className="text-[10px] text-muted-foreground">2 ตัวล่าง</div>
              <div className="font-display text-2xl font-bold text-gradient-gold">{r.result_2bottom ?? "-"}</div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function MyTickets({ type }: { type: LotteryType }) {
  const { user } = useAuth();
  const [rows, setRows] = useState<Ticket[]>([]);
  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data: t } = await supabase
        .from("lottery_tickets")
        .select("id,total_amount,total_payout,status,created_at,round_id")
        .eq("user_id", user.id).eq("lottery_type", type)
        .order("created_at", { ascending: false }).limit(30);
      const ids = (t ?? []).map((x: any) => x.id);
      const { data: items } = ids.length
        ? await supabase.from("lottery_ticket_items")
            .select("ticket_id,number,bet_type,amount,payout_rate,is_winner,payout_amount")
            .in("ticket_id", ids)
        : { data: [] as any };
      const grouped = (t ?? []).map((x: any) => ({
        ...x, items: (items ?? []).filter((i: any) => i.ticket_id === x.id),
      }));
      setRows(grouped as any);
    })();
  }, [user, type]);

  if (!user) return <p className="text-xs text-muted-foreground text-center py-6">เข้าสู่ระบบเพื่อดูโพย</p>;
  if (!rows.length) return <p className="text-xs text-muted-foreground text-center py-6">ยังไม่มีโพย</p>;

  return (
    <ul className="space-y-2">
      {rows.map((t) => (
        <li key={t.id} className="rounded-lg bg-card/60 border border-primary/20 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{new Date(t.created_at).toLocaleString("th-TH")}</span>
            <Badge variant={t.status === "won" ? "default" : t.status === "lost" ? "destructive" : "outline"}>
              {t.status === "pending" ? "รอผล" : t.status === "won" ? `ถูก +${t.total_payout}฿` : "ไม่ถูก"}
            </Badge>
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            {t.items.map((i, idx) => (
              <li key={idx} className="flex justify-between">
                <span><b className="font-mono text-primary">{i.number}</b> {BET_LABEL[i.bet_type]}</span>
                <span className={i.is_winner ? "text-success font-bold" : ""}>
                  {i.amount}฿{i.is_winner ? ` → +${i.payout_amount}฿` : ""}
                </span>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
