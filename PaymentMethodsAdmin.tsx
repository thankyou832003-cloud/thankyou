import { useEffect, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, RotateCw, Save, Trophy, Clock, Plus, Loader2, History, BookOpen, Calendar as CalIcon, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

type Board = {
  id: string;
  name: string;
  price_per_number: number;
  prize: number;
  prize_top: number;
  prize_bottom: number;
  close_at: string | null;
  draw_date: string | null;
  period: string | null;
  auto_reopen_hours: number;
  status: string;
  winning_top: number | null;
  winning_bottom: number | null;
  result_keyed_at: string | null;
};

type DrawDate = { id: string; draw_date: string; label: string | null; active: boolean };

const fmtCountdown = (target: string | null) => {
  if (!target) return "—";
  const ms = new Date(target).getTime() - Date.now();
  if (ms <= 0) return "ปิดรับแล้ว";
  const h = Math.floor(ms / 3600_000);
  const m = Math.floor((ms % 3600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  if (h > 24) return `${Math.floor(h / 24)} วัน ${h % 24} ชม.`;
  return `${h}ชม. ${m}น. ${s}ว.`;
};

export const LuckyDrawAdmin = () => {
  const [boards, setBoards] = useState<Board[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [, tick] = useState(0);

  useEffect(() => {
    load();
    const t = setInterval(() => tick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    setLoading(true);
    const [{ data: bs }, { data: hs }] = await Promise.all([
      supabase.from("boards").select("*").order("created_at"),
      supabase.from("board_history").select("*").order("settled_at", { ascending: false }).limit(10),
    ]);
    setBoards((bs ?? []) as any);
    setHistory(hs ?? []);
    setLoading(false);
  };

  const call = async (action: string, payload: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("board-admin", { body: { action, ...payload } });
    if (error) throw new Error(error.message);
    if ((data as any)?.error) throw new Error((data as any).error);
    return data;
  };

  if (loading) return <div className="card-luxe p-8 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary" /></div>;

  return (
    <div className="space-y-5">
      <div className="card-luxe p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <h2 className="font-bold text-lg">จัดการกระดาน Lucky Draw</h2>
          <CreateBoardDialog onCreated={load} call={call} />
        </div>
        <div className="grid gap-4">
          {boards.map((b) => <BoardCard key={b.id} board={b} reload={load} call={call} />)}
          {boards.length === 0 && <p className="text-sm text-muted-foreground">ยังไม่มีกระดาน — กดสร้างกระดานใหม่</p>}
        </div>
      </div>

      <RulesEditor />
      <ScheduleEditor />

      <div className="card-luxe p-5">
        <h3 className="font-bold mb-3 flex items-center gap-2"><History className="h-4 w-4 text-primary" /> ประวัติงวดล่าสุด</h3>
        {history.length === 0 ? <p className="text-sm text-muted-foreground">ยังไม่มีประวัติ</p> : (
          <div className="space-y-2">
            {history.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-lg border border-gold/30 bg-card/40 p-3 text-sm flex-wrap gap-2">
                <div>
                  <div className="font-semibold">งวด {h.period ?? "-"} • {h.draw_date ? format(new Date(h.draw_date), "dd/MM/yyyy") : "-"}</div>
                  <div className="text-xs text-muted-foreground">{h.total_bookings} เบอร์ • ฿{Number(h.total_revenue).toLocaleString()} • จ่ายรางวัล ฿{Number(h.total_payout).toLocaleString()}</div>
                </div>
                <Badge className="bg-primary/15 text-primary border-gold font-mono">เลขออก {h.winning_number !== null ? String(h.winning_number).padStart(2,"0") : "—"}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const BoardCard = ({ board, reload, call }: { board: Board; reload: () => void; call: any }) => {
  const [closeDate, setCloseDate] = useState<Date | undefined>(board.close_at ? new Date(board.close_at) : undefined);
  const [closeTime, setCloseTime] = useState(board.close_at ? format(new Date(board.close_at), "HH:mm") : "14:00");
  const [period, setPeriod] = useState(board.period ?? "");
  const [autoHours, setAutoHours] = useState(board.auto_reopen_hours);
  const [winTop, setWinTop] = useState<string>(board.winning_top !== null ? String(board.winning_top).padStart(2,"0") : "");
  const [winBot, setWinBot] = useState<string>(board.winning_bottom !== null ? String(board.winning_bottom).padStart(2,"0") : "");
  const [pTop, setPTop] = useState<number>(Number(board.prize_top ?? board.prize ?? 0));
  const [pBot, setPBot] = useState<number>(Number(board.prize_bottom ?? 0));
  const [price, setPrice] = useState<number>(Number(board.price_per_number));
  const [busy, setBusy] = useState<string | null>(null);

  const computedClose = closeDate ? (() => {
    const d = new Date(closeDate);
    const [h, m] = closeTime.split(":").map(Number);
    d.setHours(h ?? 14, m ?? 0, 0, 0);
    return d;
  })() : null;

  const savePrizes = async () => {
    setBusy("prize");
    try {
      await call("set_prizes", { board_id: board.id, prize_top: pTop, prize_bottom: pBot, price_per_number: price });
      toast.success("บันทึกราคาและรางวัลแล้ว");
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const saveSchedule = async () => {
    setBusy("save");
    try {
      await call("set_close_time", {
        board_id: board.id,
        close_at: computedClose?.toISOString() ?? null,
        draw_date: closeDate ? format(closeDate, "yyyy-MM-dd") : null,
        period, auto_reopen_hours: autoHours,
      });
      toast.success("บันทึกการตั้งค่างวดแล้ว");
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const submitResult = async () => {
    const top = winTop === "" ? null : parseInt(winTop, 10);
    const bot = winBot === "" ? null : parseInt(winBot, 10);
    if (top === null && bot === null) return toast.error("กรอกเลขบนหรือเลขล่างอย่างน้อยหนึ่งช่อง");
    setBusy("result");
    try {
      const r: any = await call("key_result", { board_id: board.id, winning_top: top, winning_bottom: bot });
      toast.success(`บันทึกผลแล้ว — ผู้ถูกรางวัลบน ${r.top_winners} • ล่าง ${r.bottom_winners}`);
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  const resetNow = async () => {
    if (!confirm("รีเซ็ตกระดาน? ข้อมูลการจองทั้งหมดจะถูกล้างและบันทึกเป็นประวัติ")) return;
    setBusy("reset");
    try {
      const next = computedClose ? new Date(computedClose.getTime() + 86400_000) : null;
      await call("reset_board", {
        board_id: board.id,
        next_close_at: next?.toISOString() ?? null,
        next_draw_date: next ? format(next, "yyyy-MM-dd") : null,
        next_period: period,
      });
      toast.success("รีเซ็ตกระดาน เปิดงวดใหม่แล้ว");
      reload();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  };

  return (
    <div className="rounded-xl border border-gold/40 bg-card/40 p-4 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display text-xl text-primary">{board.name}</h3>
            <Badge className={cn("border",
              board.status === "open" && "bg-success/15 text-success border-success/40",
              board.status === "closed" && "bg-amber-500/15 text-amber-500 border-amber-500/40",
              board.status === "settled" && "bg-primary/15 text-primary border-gold")}>
              {board.status === "open" ? "เปิดรับ" : board.status === "closed" ? "ปิดรับ" : "ประกาศผลแล้ว"}
            </Badge>
          </div>
          <div className="text-xs text-muted-foreground mt-1">
            ราคา ฿{board.price_per_number}/เบอร์ • บน ฿{Number(board.prize_top ?? board.prize).toLocaleString()} • ล่าง ฿{Number(board.prize_bottom ?? 0).toLocaleString()}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-muted-foreground flex items-center gap-1 justify-end"><Clock className="h-3 w-3" /> เหลือเวลา</div>
          <div className="font-mono font-bold text-primary">{fmtCountdown(board.close_at)}</div>
        </div>
      </div>

      {/* Prizes & price */}
      <div className="rounded-lg border border-gold/30 bg-background/50 p-3 grid gap-3 md:grid-cols-4">
        <div>
          <Label className="text-xs">ราคา/เบอร์</Label>
          <Input type="number" value={price} onChange={(e) => setPrice(+e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">รางวัลบน (฿)</Label>
          <Input type="number" value={pTop} onChange={(e) => setPTop(+e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">รางวัลล่าง (฿)</Label>
          <Input type="number" value={pBot} onChange={(e) => setPBot(+e.target.value)} />
        </div>
        <div className="flex items-end">
          <Button variant="gold" onClick={savePrizes} disabled={busy !== null} className="w-full">
            {busy === "prize" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} บันทึกอัตราจ่าย
          </Button>
        </div>
      </div>

      {/* Schedule */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label className="text-xs">งวดที่</Label>
          <Input value={period} onChange={(e) => setPeriod(e.target.value)} placeholder="16/05/26" />
        </div>
        <div className="flex flex-col">
          <Label className="text-xs">วันที่ปิดรับ</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("justify-start text-left font-normal", !closeDate && "text-muted-foreground")}>
                <CalendarIcon className="h-3 w-3" />
                {closeDate ? format(closeDate, "dd/MM/yyyy") : "เลือกวัน"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={closeDate} onSelect={setCloseDate} initialFocus className={cn("p-3 pointer-events-auto")} />
            </PopoverContent>
          </Popover>
        </div>
        <div>
          <Label className="text-xs">เวลา (HH:mm)</Label>
          <Input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">เปิดงวดถัดไปหลังประกาศ (ชม.)</Label>
          <Input type="number" min={1} value={autoHours} onChange={(e) => setAutoHours(parseInt(e.target.value) || 3)} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="gold" onClick={saveSchedule} disabled={busy !== null}>
          {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} บันทึกตั้งค่างวด
        </Button>
        <Button variant="outline" onClick={resetNow} disabled={busy !== null} className="border-amber-500/60 text-amber-500 hover:bg-amber-500/10">
          {busy === "reset" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />} รีเซ็ตกระดาน
        </Button>
      </div>

      {/* Key results */}
      <div className="rounded-lg border border-gold/40 bg-background/60 p-4">
        <Label className="text-xs flex items-center gap-1 mb-2"><Trophy className="h-3 w-3 text-primary" /> คีย์ผลรางวัล (เลขท้าย 2 ตัว)</Label>
        <div className="grid gap-2 md:grid-cols-[120px_120px_1fr]">
          <div>
            <Label className="text-[10px] text-muted-foreground">เลขบน</Label>
            <Input inputMode="numeric" maxLength={2} placeholder="00-99" value={winTop}
              onChange={(e) => setWinTop(e.target.value.replace(/\D/g, "").slice(0, 2))}
              className="font-mono text-lg text-center tracking-widest" />
          </div>
          <div>
            <Label className="text-[10px] text-muted-foreground">เลขล่าง</Label>
            <Input inputMode="numeric" maxLength={2} placeholder="00-99" value={winBot}
              onChange={(e) => setWinBot(e.target.value.replace(/\D/g, "").slice(0, 2))}
              className="font-mono text-lg text-center tracking-widest" />
          </div>
          <div className="flex items-end">
            <Button variant="gold" onClick={submitResult} disabled={busy !== null || (winTop === "" && winBot === "")} className="w-full">
              {busy === "result" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trophy className="h-4 w-4" />} บันทึกผล + จ่ายรางวัลอัตโนมัติ
            </Button>
          </div>
        </div>
        {(board.winning_top !== null || board.winning_bottom !== null) && (
          <p className="text-xs text-muted-foreground mt-2">
            งวดนี้: บน <span className="font-mono font-bold text-primary">{board.winning_top !== null ? String(board.winning_top).padStart(2,"0") : "—"}</span>
            {" • "}ล่าง <span className="font-mono font-bold text-primary">{board.winning_bottom !== null ? String(board.winning_bottom).padStart(2,"0") : "—"}</span>
            {board.result_keyed_at && ` • ${format(new Date(board.result_keyed_at), "dd/MM/yyyy HH:mm")}`}
          </p>
        )}
      </div>
    </div>
  );
};

const CreateBoardDialog = ({ onCreated, call }: { onCreated: () => void; call: any }) => {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState(20);
  const [pTop, setPTop] = useState(1000);
  const [pBot, setPBot] = useState(500);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!name) return toast.error("ใส่ชื่อกระดาน");
    setBusy(true);
    try {
      const close = new Date(Date.now() + 86400_000);
      await call("create_board", {
        name, price_per_number: price, prize_top: pTop, prize_bottom: pBot,
        close_at: close.toISOString(), draw_date: format(close, "yyyy-MM-dd"), auto_reopen_hours: 3,
      });
      toast.success("สร้างกระดานแล้ว");
      setOpen(false); setName(""); onCreated();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  if (!open) return <Button variant="luxe" size="sm" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> สร้างกระดานใหม่</Button>;

  return (
    <div className="w-full rounded-xl border border-gold/40 p-3 grid gap-2 md:grid-cols-[1fr_100px_100px_100px_auto_auto]">
      <Input placeholder="ชื่อกระดาน" value={name} onChange={(e) => setName(e.target.value)} />
      <Input type="number" placeholder="ราคา" value={price} onChange={(e) => setPrice(+e.target.value)} />
      <Input type="number" placeholder="รางวัลบน" value={pTop} onChange={(e) => setPTop(+e.target.value)} />
      <Input type="number" placeholder="รางวัลล่าง" value={pBot} onChange={(e) => setPBot(+e.target.value)} />
      <Button variant="gold" size="sm" onClick={submit} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "สร้าง"}</Button>
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>ยกเลิก</Button>
    </div>
  );
};

const RulesEditor = () => {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => { (async () => {
    const { data, error } = await supabase.functions.invoke("board-admin", { body: { action: "get_board_rules" } });
    if (error || (data as any)?.error) toast.error("โหลดกติกาไม่สำเร็จ");
    const r = (data as any)?.value?.rules;
    if (Array.isArray(r)) setText(r.join("\n"));
    setLoading(false);
  })(); }, []);

  const save = async () => {
    setBusy(true);
    const rules = text.split("\n").map((l) => l.trim()).filter(Boolean);
    const { data, error } = await supabase.functions.invoke("board-admin", { body: { action: "save_board_rules", rules } });
    setBusy(false);
    if (error || (data as any)?.error) return toast.error((data as any)?.error ?? error?.message ?? "บันทึกไม่สำเร็จ");
    toast.success("บันทึกกติกาแล้ว");
  };

  return (
    <div className="card-luxe p-5">
      <h3 className="font-bold mb-2 flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" /> กติกาการเล่น (แต่ละบรรทัด = 1 ข้อ)</h3>
      {loading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : (
        <>
          <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="พิมพ์กติกาแต่ละข้อ บรรทัดละข้อ" className="font-mono text-sm" />
          <Button variant="gold" className="mt-3" onClick={save} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} บันทึกกติกา
          </Button>
        </>
      )}
    </div>
  );
};

const ScheduleEditor = () => {
  const [items, setItems] = useState<DrawDate[]>([]);
  const [date, setDate] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await (supabase as any).from("draw_schedule").select("*").order("draw_date");
    setItems((data ?? []) as DrawDate[]);
  };
  useEffect(() => { load(); }, []);

  const add = async () => {
    if (!date) return toast.error("เลือกวันที่");
    setBusy(true);
    const { error } = await (supabase as any).from("draw_schedule").insert({ draw_date: date, label: label || null });
    setBusy(false);
    if (error) return toast.error(error.message);
    setDate(""); setLabel(""); load();
    toast.success("เพิ่มงวดแล้ว");
  };

  const remove = async (id: string) => {
    if (!confirm("ลบงวดนี้?")) return;
    await (supabase as any).from("draw_schedule").delete().eq("id", id);
    load();
  };

  return (
    <div className="card-luxe p-5">
      <h3 className="font-bold mb-3 flex items-center gap-2"><CalIcon className="h-4 w-4 text-primary" /> ตารางงวดหวยไทย</h3>
      <div className="grid gap-2 md:grid-cols-[180px_1fr_auto] mb-3">
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Input placeholder="ชื่องวด เช่น งวด 16 พ.ค. 26" value={label} onChange={(e) => setLabel(e.target.value)} />
        <Button variant="gold" onClick={add} disabled={busy}><Plus className="h-4 w-4" /> เพิ่มงวด</Button>
      </div>
      <div className="grid gap-1.5 max-h-72 overflow-auto">
        {items.length === 0 && <p className="text-sm text-muted-foreground">ยังไม่มีงวด</p>}
        {items.map((it) => (
          <div key={it.id} className="flex items-center justify-between rounded-md border border-gold/30 bg-card/40 px-3 py-2 text-sm">
            <div>
              <span className="font-mono font-bold text-primary">{format(new Date(it.draw_date), "dd/MM/yyyy")}</span>
              {it.label && <span className="ml-2 text-muted-foreground">• {it.label}</span>}
            </div>
            <Button variant="ghost" size="icon" onClick={() => remove(it.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </div>
  );
};
