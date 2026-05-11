import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWallet } from "@/context/WalletContext";
import { useEffect, useMemo, useState } from "react";
import { Lock, Trophy, Clock, Hash, X, Loader2, BookOpen, Crown, Calendar as CalIcon, Sparkles, History } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Board = {
  id: string;
  name: string;
  price_per_number: number;
  prize: number;
  prize_top: number;
  prize_bottom: number;
  total_numbers: number;
  close_at: string | null;
  draw_date: string | null;
  period: string | null;
  status: string;
  winning_number: number | null;
  winning_top: number | null;
  winning_bottom: number | null;
};

type WinnerRow = {
  number: number;
  winner_type: string | null;
  user_id: string;
  display?: string;
  prize?: number;
  board_name?: string;
  created_at?: string;
};

type HistoryRow = {
  id: string;
  board_id: string;
  period: string | null;
  draw_date: string | null;
  winning_number: number | null;
  total_bookings: number;
  total_revenue: number;
  total_payout: number;
  settled_at: string;
  board_name?: string;
};

const fmtClose = (s: string | null) => s ? new Date(s).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "—";

const fmtCountdown = (s: string | null) => {
  if (!s) return "—";
  const ms = new Date(s).getTime() - Date.now();
  if (ms <= 0) return "ปิดรับแล้ว";
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const sec = totalSec % 60;
  if (d > 0) return `${d} วัน ${h} ชม. ${m} น.`;
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
};

const maskName = (name: string | null | undefined, email?: string | null) => {
  const src = (name || email || "ผู้เล่น").trim();
  if (src.length <= 2) return src[0] + "***";
  return src.slice(0, 2) + "***" + src.slice(-1);
};

const fmtDate = (s: string | null) => s ? new Date(s).toLocaleDateString("th-TH", { dateStyle: "medium" }) : "—";

const GoldBoard = () => {
  const { balance, refresh: refreshWallet } = useWallet();
  const [boards, setBoards] = useState<Board[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [bookedSet, setBookedSet] = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rules, setRules] = useState<string[]>([]);
  const [winners, setWinners] = useState<WinnerRow[]>([]);
  const [recentWinners, setRecentWinners] = useState<WinnerRow[]>([]);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyDetail, setHistoryDetail] = useState<HistoryRow | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    (async () => {
      const [{ data: bs }, { data: rs }] = await Promise.all([
        supabase.from("boards").select("*").eq("active", true).order("price_per_number"),
        (supabase as any).from("settings").select("value").eq("key", "board_rules").maybeSingle(),
      ]);
      setBoards((bs ?? []) as any);
      if (bs && bs.length > 0) setActiveId(bs[0].id);
      const r = (rs as any)?.value?.rules;
      if (Array.isArray(r)) setRules(r);
      setLoading(false);
    })();
  }, []);

  // Load Hall-of-Fame: recent 10 winners across all boards
  const reloadRecentWinners = async () => {
    const { data: rows } = await (supabase as any).from("board_bookings")
      .select("number,winner_type,user_id,created_at,board_id")
      .eq("is_winner", true).order("created_at", { ascending: false }).limit(10);
    if (!rows || rows.length === 0) { setRecentWinners([]); return; }
    const userIds = Array.from(new Set(rows.map((r: any) => r.user_id)));
    const boardIds = Array.from(new Set(rows.map((r: any) => r.board_id)));
    const [{ data: profs }, { data: bds }] = await Promise.all([
      supabase.from("profiles").select("id,display_name,email").in("id", userIds as string[]),
      supabase.from("boards").select("id,name,prize_top,prize_bottom").in("id", boardIds as string[]),
    ]);
    const pLut = new Map((profs ?? []).map((p: any) => [p.id, p]));
    const bLut = new Map((bds ?? []).map((b: any) => [b.id, b]));
    setRecentWinners(rows.map((r: any) => {
      const b = bLut.get(r.board_id);
      return {
        ...r,
        display: maskName(pLut.get(r.user_id)?.display_name, pLut.get(r.user_id)?.email),
        prize: r.winner_type === "bottom" ? Number(b?.prize_bottom ?? 0) : Number(b?.prize_top ?? 0),
        board_name: b?.name,
      };
    }));
  };

  // Load history
  const reloadHistory = async () => {
    const { data: rows } = await (supabase as any).from("board_history")
      .select("*").order("settled_at", { ascending: false }).limit(50);
    if (!rows) { setHistory([]); return; }
    const boardIds = Array.from(new Set(rows.map((r: any) => r.board_id)));
    const { data: bds } = await supabase.from("boards").select("id,name").in("id", boardIds as string[]);
    const bLut = new Map((bds ?? []).map((b: any) => [b.id, b.name]));
    setHistory(rows.map((r: any) => ({ ...r, board_name: bLut.get(r.board_id) })));
  };

  useEffect(() => { reloadRecentWinners(); reloadHistory(); }, []);

  const reloadBoards = async () => {
    const { data } = await supabase.from("boards").select("*").eq("active", true).order("price_per_number");
    setBoards((data ?? []) as any);
  };

  // Bookings + realtime
  useEffect(() => {
    if (!activeId) return;
    setSelected([]);
    let alive = true;
    (async () => {
      const { data } = await (supabase as any).from("board_bookings")
        .select("number,winner_type,user_id").eq("board_id", activeId);
      if (!alive) return;
      setBookedSet(new Set((data ?? []).map((d: any) => d.number)));
    })();
    const ch = supabase
      .channel(`board-${activeId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "board_bookings", filter: `board_id=eq.${activeId}` }, (payload: any) => {
        setBookedSet((prev) => {
          const next = new Set(prev);
          if (payload.eventType === "INSERT") next.add(payload.new.number);
          if (payload.eventType === "DELETE") next.delete(payload.old.number);
          return next;
        });
        if (payload.eventType === "INSERT") {
          setSelected((sel) => sel.includes(payload.new.number)
            ? (toast.warning(`เลข ${String(payload.new.number).padStart(2,"0")} เพิ่งถูกจองไป`), sel.filter((n) => n !== payload.new.number))
            : sel);
        }
        if (payload.eventType === "UPDATE" && payload.new?.is_winner) {
          reloadRecentWinners();
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "boards", filter: `id=eq.${activeId}` }, () => {
        reloadBoards(); reloadRecentWinners(); reloadHistory();
      })
      .subscribe();
    return () => { alive = false; supabase.removeChannel(ch); };
  }, [activeId]);

  const board = boards.find((b) => b.id === activeId) ?? null;

  // Load winners for transparency when settled
  useEffect(() => {
    if (!board || board.status !== "settled") { setWinners([]); return; }
    (async () => {
      const { data: rows } = await (supabase as any).from("board_bookings")
        .select("number,winner_type,user_id").eq("board_id", board.id).eq("is_winner", true);
      if (!rows || rows.length === 0) { setWinners([]); return; }
      const userIds: string[] = Array.from(new Set(rows.map((r: any) => r.user_id as string)));
      const { data: profs } = await supabase.from("profiles")
        .select("id,display_name,email").in("id", userIds);
      const lut = new Map((profs ?? []).map((p: any) => [p.id, p]));
      setWinners(rows.map((r: any) => ({
        ...r,
        display: maskName(lut.get(r.user_id)?.display_name, lut.get(r.user_id)?.email),
      })));
    })();
  }, [board?.id, board?.status, board?.winning_top, board?.winning_bottom]);

  const isClosed = useMemo(() => {
    if (!board) return true;
    if (board.status !== "open") return true;
    if (board.close_at && new Date(board.close_at).getTime() <= Date.now()) return true;
    return false;
  }, [board, Date.now()]);

  const total = useMemo(() => board ? selected.length * Number(board.price_per_number) : 0, [selected, board]);

  const toggle = (n: number) => {
    if (isClosed) return toast.error("กระดานนี้ปิดรับแล้ว");
    if (bookedSet.has(n)) return toast.error(`เลข ${String(n).padStart(2,"0")} ถูกจองแล้ว`);
    setSelected((s) => s.includes(n) ? s.filter((x) => x !== n) : [...s, n]);
  };

  const confirm = async () => {
    if (!board || selected.length === 0) return;
    if (isClosed) return toast.error("กระดานนี้ปิดรับแล้ว");
    if (balance < total) return toast.error("เครดิตไม่พอ");
    setSubmitting(true);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { toast.error("กรุณาเข้าสู่ระบบ"); setSubmitting(false); return; }

    // Insert bookings first (will fail if numbers taken)
    const rows = selected.map((n) => ({ board_id: board.id, user_id: userData.user!.id, number: n, price: board.price_per_number }));
    const { error: bookErr } = await supabase.from("board_bookings").insert(rows);
    if (bookErr) {
      setSubmitting(false);
      return toast.error("จองไม่สำเร็จ — เลขอาจถูกจองไปแล้ว");
    }

    // Deduct credit via edge function (atomic, server-side)
    const { error: payErr } = await supabase.functions.invoke("board-admin", {
      body: {
        action: "pay_board_booking",
        board_id: board.id,
        amount: total,
        count: selected.length,
      },
    });
    setSubmitting(false);
    if (payErr) {
      // Rollback bookings if payment failed
      await supabase.from("board_bookings").delete()
        .eq("board_id", board.id).eq("user_id", userData.user.id).in("number", selected);
      return toast.error("หักเครดิตไม่สำเร็จ");
    }
    await refreshWallet();
    toast.success("จองเลขสำเร็จ! ขอให้คุณโชคดี 🍀", { description: `${selected.length} เบอร์ • ฿${total.toLocaleString()}` });
    setSelected([]);
  };

  if (loading) return <Layout><div className="container py-20 text-center"><Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" /></div></Layout>;
  if (!board) return <Layout><div className="container py-20 text-center text-muted-foreground">ยังไม่มีกระดานที่เปิด</div></Layout>;

  return (
    <Layout>
      <section className="container py-8 pb-32">
        <div className="text-center mb-6">
          <Badge className="bg-primary/15 text-primary border-gold mb-2">กระดานเบอร์เงิน Gold Board</Badge>
          <h1 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold">เลือกเลขนำโชคของคุณ</h1>
          {board.period && <p className="text-sm text-muted-foreground mt-2">งวด {board.period}</p>}
          <div className="mt-3 flex items-center justify-center gap-2">
            <RulesDialog rules={rules} />
          </div>
        </div>

        {/* Marquee of recent winners */}
        {recentWinners.length > 0 && (
          <div className="mb-5 overflow-hidden rounded-lg border border-gold bg-gradient-to-r from-primary/10 via-primary/5 to-primary/10">
            <div className="flex items-center gap-2 px-3 py-2">
              <Sparkles className="h-4 w-4 text-primary shrink-0 animate-pulse" />
              <div className="flex-1 overflow-hidden whitespace-nowrap">
                <div className="inline-block animate-[marquee_45s_linear_infinite]">
                  {[...recentWinners, ...recentWinners].map((w, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 mx-6 text-sm">
                      🎉 ยินดีกับ <span className="font-bold text-primary">{w.display}</span>
                      ถูกรางวัล <span className="font-mono font-bold text-primary">{String(w.number).padStart(2,"0")}</span>
                      ({w.winner_type === "bottom" ? "ล่าง" : "บน"}) รับ <span className="font-bold text-primary">฿{Number(w.prize ?? 0).toLocaleString()}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        <Tabs defaultValue="play">
          <TabsList className="mx-auto mb-4 grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="play">กระดาน</TabsTrigger>
            <TabsTrigger value="results"><History className="h-4 w-4 mr-1" /> ผลรางวัล</TabsTrigger>
          </TabsList>

          <TabsContent value="play">
            <div className="flex justify-center gap-2 mb-6 flex-wrap">
              {boards.map((b) => (
                <button key={b.id} onClick={() => setActiveId(b.id)}
                  className={`rounded-full px-6 py-2.5 font-display font-bold transition-smooth ${activeId === b.id ? "bg-gradient-gold text-primary-foreground glow-gold-sm" : "border border-gold bg-card/60 text-foreground hover:border-primary"}`}>
                  {b.name}
                </button>
              ))}
            </div>

            <div className="card-luxe p-5 mb-6 grid gap-4 md:grid-cols-4 text-sm">
              <div className="flex items-center gap-3">
                <Trophy className="h-8 w-8 text-primary shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground">รางวัลบน</div>
                  <div className="font-bold">฿{Number(board.prize_top ?? board.prize).toLocaleString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Crown className="h-8 w-8 text-primary shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground">รางวัลล่าง</div>
                  <div className="font-bold">฿{Number(board.prize_bottom ?? 0).toLocaleString()}</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Hash className="h-8 w-8 text-primary shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground">สถานะ</div>
                  <div className="font-bold">ขายแล้ว {bookedSet.size}/100 เบอร์</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-8 w-8 text-primary shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground">{isClosed ? "ปิดรับเมื่อ" : "เหลือเวลา"}</div>
                  <div className={`font-bold font-mono ${isClosed ? "text-destructive" : "text-foreground"}`}>
                    {isClosed ? fmtClose(board.close_at) : fmtCountdown(board.close_at)}
                  </div>
                </div>
              </div>
            </div>

            {board.status === "settled" && (
              <div className="card-luxe p-5 mb-4 border-primary/50 bg-primary/5">
                <p className="font-bold text-primary text-center mb-3">🎉 ประกาศผลรางวัล</p>
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="rounded-lg border border-gold/40 bg-card/60 p-4 text-center">
                    <div className="text-xs text-muted-foreground">เลขบน</div>
                    <div className="font-display text-4xl text-gradient-gold font-bold">
                      {board.winning_top !== null ? String(board.winning_top).padStart(2,"0") : "—"}
                    </div>
                  </div>
                  <div className="rounded-lg border border-gold/40 bg-card/60 p-4 text-center">
                    <div className="text-xs text-muted-foreground">เลขล่าง</div>
                    <div className="font-display text-4xl text-gradient-gold font-bold">
                      {board.winning_bottom !== null ? String(board.winning_bottom).padStart(2,"0") : "—"}
                    </div>
                  </div>
                </div>

                {winners.length > 0 && (
                  <div className="mt-4">
                    <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1"><Crown className="h-3 w-3 text-primary" /> รายชื่อผู้ถูกรางวัล (ย่อเพื่อความเป็นส่วนตัว)</div>
                    <div className="flex flex-wrap gap-2">
                      {winners.map((w, i) => (
                        <span key={i} className="rounded-md border border-gold/40 bg-background/60 px-2.5 py-1 text-xs">
                          <span className="font-mono text-primary font-bold">{String(w.number).padStart(2,"0")}</span>
                          <span className="mx-1.5 text-muted-foreground">•</span>
                          <span className="font-medium">{w.display}</span>
                          <span className="ml-1.5 text-[10px] text-muted-foreground">({w.winner_type === "top" ? "บน" : "ล่าง"})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {isClosed && board.status !== "settled" && (
              <div className="card-luxe p-4 mb-4 border-destructive/50 bg-destructive/10 text-center">
                <p className="font-bold text-destructive">⛔ กระดานนี้ปิดรับแล้ว — รอประกาศผลรางวัล</p>
              </div>
            )}

            <div className="card-luxe p-3 md:p-5">
              <div className="grid grid-cols-5 md:grid-cols-10 gap-1.5 md:gap-2">
                {Array.from({ length: 100 }, (_, i) => i).map((n) => {
                  const isBooked = bookedSet.has(n);
                  const isSelected = selected.includes(n);
                  return (
                    <button key={n} onClick={() => toggle(n)} disabled={isBooked || isClosed}
                      className={`aspect-square rounded-lg font-mono font-bold text-sm md:text-base transition-smooth relative ${
                        isSelected ? "bg-gradient-gold text-primary-foreground glow-gold-sm scale-105"
                        : isBooked || isClosed ? "bg-muted/50 text-muted-foreground/40 cursor-not-allowed border border-border"
                        : "bg-card border border-gold/40 text-foreground hover:border-primary hover:text-primary hover:bg-primary/5"
                      }`}>
                      {String(n).padStart(2, "0")}
                      {isBooked && <Lock className="absolute top-0.5 right-0.5 h-2.5 w-2.5" />}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-card border border-gold/40" /> ว่าง</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-gradient-gold" /> เลือก</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-muted/50 border border-border" /> ถูกจอง</span>
              </div>
            </div>

            {board.draw_date && (
              <div className="mt-4 text-xs text-muted-foreground text-center flex items-center justify-center gap-1">
                <CalIcon className="h-3 w-3" /> งวดประกาศผล: {new Date(board.draw_date).toLocaleDateString("th-TH", { dateStyle: "long" })}
              </div>
            )}

            {/* Hall of Fame */}
            {recentWinners.length > 0 && (
              <div className="card-luxe mt-6 p-5 border-gold">
                <div className="mb-3 flex items-center gap-2">
                  <Crown className="h-5 w-5 text-primary" />
                  <h3 className="font-display text-lg font-bold text-gradient-gold">Hall of Fame — ผู้โชคดีล่าสุด</h3>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {recentWinners.map((w, i) => (
                    <div key={i} className="flex items-center justify-between rounded-md border border-gold/30 bg-background/40 px-3 py-2 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-2xl font-bold text-gradient-gold">{String(w.number).padStart(2,"0")}</span>
                        <div>
                          <div className="font-medium">{w.display}</div>
                          <div className="text-[10px] text-muted-foreground">{w.board_name} • {w.winner_type === "bottom" ? "เลขล่าง" : "เลขบน"}</div>
                        </div>
                      </div>
                      <div className="font-bold text-primary">฿{Number(w.prize ?? 0).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="results">
            {/* Current open boards live results */}
            <div className="card-luxe mb-5 border-gold p-5">
              <h3 className="mb-3 font-display text-lg font-bold text-gradient-gold flex items-center gap-2">
                <Trophy className="h-5 w-5 text-primary" /> ผลรางวัลล่าสุด
              </h3>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {boards.filter((b) => b.status === "settled").map((b) => (
                  <div key={b.id} className="rounded-lg border-2 border-gold bg-gradient-to-b from-card to-background/60 p-4 text-center shadow-gold-sm">
                    <div className="text-xs font-medium text-muted-foreground">{b.name}</div>
                    <div className="text-[11px] text-muted-foreground mb-2">งวด {b.period ?? fmtDate(b.draw_date)}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="text-[10px] text-muted-foreground">บน</div>
                        <div className="font-display text-3xl font-bold text-gradient-gold">
                          {b.winning_top !== null ? String(b.winning_top).padStart(2,"0") : "—"}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-muted-foreground">ล่าง</div>
                        <div className="font-display text-3xl font-bold text-gradient-gold">
                          {b.winning_bottom !== null ? String(b.winning_bottom).padStart(2,"0") : "—"}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                {boards.filter((b) => b.status === "settled").length === 0 && (
                  <p className="col-span-full text-center text-sm text-muted-foreground">ยังไม่มีผลรางวัลของงวดที่กำลังเปิด</p>
                )}
              </div>
            </div>

            <div className="card-luxe border-gold p-5">
              <h3 className="mb-3 font-display text-lg font-bold text-gradient-gold flex items-center gap-2">
                <History className="h-5 w-5 text-primary" /> ย้อนหลัง
              </h3>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>งวด</TableHead>
                      <TableHead>กระดาน</TableHead>
                      <TableHead className="text-center">เลขที่ออก</TableHead>
                      <TableHead className="text-right">ผู้ร่วมเล่น</TableHead>
                      <TableHead className="text-right">ยอดจ่าย</TableHead>
                      <TableHead className="text-center">รายละเอียด</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">ยังไม่มีประวัติงวด</TableCell></TableRow>
                    )}
                    {history.map((h) => (
                      <TableRow key={h.id}>
                        <TableCell className="text-sm">{h.period ?? fmtDate(h.draw_date)}</TableCell>
                        <TableCell className="text-sm">{h.board_name ?? "—"}</TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono font-bold text-primary text-lg">
                            {h.winning_number !== null ? String(h.winning_number).padStart(2,"0") : "—"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-mono text-sm">{h.total_bookings}</TableCell>
                        <TableCell className="text-right font-mono text-sm">฿{Number(h.total_payout).toLocaleString()}</TableCell>
                        <TableCell className="text-center">
                          <Button size="sm" variant="outline" className="border-gold" onClick={() => setHistoryDetail(h)}>ดู</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>

            <Dialog open={!!historyDetail} onOpenChange={(o) => !o && setHistoryDetail(null)}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="text-gradient-gold font-display">รายละเอียดงวด</DialogTitle>
                </DialogHeader>
                {historyDetail && (
                  <div className="space-y-2 text-sm">
                    <Row k="กระดาน" v={historyDetail.board_name ?? "—"} />
                    <Row k="งวด" v={historyDetail.period ?? fmtDate(historyDetail.draw_date)} />
                    <Row k="วันออกผล" v={fmtDate(historyDetail.draw_date)} />
                    <Row k="เลขที่ออก" v={historyDetail.winning_number !== null ? String(historyDetail.winning_number).padStart(2,"0") : "—"} />
                    <Row k="จำนวนผู้ร่วมเล่น" v={String(historyDetail.total_bookings)} />
                    <Row k="ยอดเก็บ" v={`฿${Number(historyDetail.total_revenue).toLocaleString()}`} />
                    <Row k="ยอดจ่ายรางวัล" v={`฿${Number(historyDetail.total_payout).toLocaleString()}`} />
                    <Row k="วันปิดงวด" v={new Date(historyDetail.settled_at).toLocaleString("th-TH")} />
                  </div>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>
        </Tabs>
      </section>

      {selected.length > 0 && !isClosed && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t-2 border-primary bg-background/95 backdrop-blur-xl shadow-gold-lg animate-float-up">
          <div className="container py-4 flex items-center gap-4 flex-wrap">
            <div className="flex-1 min-w-[200px]">
              <div className="text-xs text-muted-foreground mb-1">เบอร์ที่เลือก ({selected.length})</div>
              <div className="flex flex-wrap gap-1.5">
                {selected.sort((a, b) => a - b).map((n) => (
                  <button key={n} onClick={() => toggle(n)} className="rounded-md bg-gradient-gold text-primary-foreground px-2 py-0.5 text-xs font-mono font-bold flex items-center gap-1 hover:scale-105 transition-smooth">
                    {String(n).padStart(2, "0")} <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-muted-foreground">รวม</div>
              <div className="font-display text-2xl font-bold text-gradient-gold">฿{total.toLocaleString()}</div>
              <div className="text-[10px] text-muted-foreground">เครดิตคงเหลือ {balance.toLocaleString()}</div>
            </div>
            <Button variant="gold" size="lg" onClick={confirm} disabled={submitting}>
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "ยืนยันการซื้อ"}
            </Button>
          </div>
        </div>
      )}
    </Layout>
  );
};

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex justify-between border-b border-border/50 py-1.5">
    <span className="text-muted-foreground">{k}</span>
    <span className="font-medium">{v}</span>
  </div>
);

const RulesDialog = ({ rules }: { rules: string[] }) => (
  <Dialog>
    <DialogTrigger asChild>
      <Button variant="outline" size="sm" className="border-gold">
        <BookOpen className="h-4 w-4" /> ดูกติกา
      </Button>
    </DialogTrigger>
    <DialogContent className="max-w-md">
      <DialogHeader>
        <DialogTitle className="text-gradient-gold font-display">📜 กติกาการเล่น</DialogTitle>
      </DialogHeader>
      {rules.length === 0 ? (
        <p className="text-sm text-muted-foreground">ยังไม่ได้ตั้งค่ากติกา</p>
      ) : (
        <ol className="list-decimal pl-5 space-y-2 text-sm">
          {rules.map((r, i) => <li key={i}>{r}</li>)}
        </ol>
      )}
    </DialogContent>
  </Dialog>
);

export default GoldBoard;
