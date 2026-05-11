import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Trash2, Save, Eye, Trophy, Lock, Hash } from "lucide-react";
import {
  BET_LABEL,
  BET_DIGITS,
  LOTTERY_LABEL,
  DEFAULT_RATES,
  type BetType,
  type LotteryType,
  type PayoutRates,
} from "@/lib/lottery";

type Round = {
  id: string;
  lottery_type: LotteryType;
  draw_date: string;
  close_at: string | null;
  status: "open" | "closed" | "settled";
  result_3top: string | null;
  result_2bottom: string | null;
  payout_rates: PayoutRates;
  created_at: string;
  settled_at: string | null;
};

export const LotteryAdmin = () => {
  const [type, setType] = useState<LotteryType>("thai");
  return (
    <div className="space-y-4">
      <Tabs value={type} onValueChange={(v) => setType(v as LotteryType)}>
        <TabsList>
          <TabsTrigger value="thai">หวยไทย</TabsTrigger>
          <TabsTrigger value="lao">หวยลาว</TabsTrigger>
        </TabsList>
        <TabsContent value="thai" className="space-y-4 mt-4">
          <TypeSection type="thai" />
        </TabsContent>
        <TabsContent value="lao" className="space-y-4 mt-4">
          <TypeSection type="lao" />
        </TabsContent>
      </Tabs>
    </div>
  );
};

const TypeSection = ({ type }: { type: LotteryType }) => {
  const [round, setRound] = useState<Round | null>(null);
  const [history, setHistory] = useState<Round[]>([]);
  const [reload, setReload] = useState(0);

  const load = async () => {
    const { data } = await supabase
      .from("lottery_rounds")
      .select("*")
      .eq("lottery_type", type)
      .order("draw_date", { ascending: false });
    const all = (data ?? []) as any as Round[];
    const cur = all.find((r) => r.status !== "settled") ?? null;
    setRound(cur);
    setHistory(all);
  };

  const deleteRound = async (id: string) => {
    if (!confirm("ยืนยันว่าจะลบงวดนี้ใช่ไหม?")) return;
    const { error } = await supabase.from("lottery_rounds").delete().eq("id", id);
    if (error) {
      toast.error("ลบไม่สำเร็จ: " + error.message);
    } else {
      toast.success("ลบงวดเรียบร้อยแล้ว");
      setReload((x) => x + 1);
    }
  };

  useEffect(() => {
    load();
  }, [type, reload]);

  return (
    <>
      <RoundManager type={type} round={round} onChanged={() => setReload((x) => x + 1)} />
      {round && (
        <>
          <BlockedNumbers round={round} />
          <NumberLimits round={round} />
          {round.status !== "settled" && <SettleResult round={round} onSettled={() => setReload((x) => x + 1)} />}
        </>
      )}
      <HistoryArchive type={type} rows={history} onDelete={deleteRound} />
    </>
  );
};

/* ------- งวดปัจจุบัน ------- */
const RoundManager = ({
  type,
  round,
  onChanged,
}: {
  type: LotteryType;
  round: Round | null;
  onChanged: () => void;
}) => {
  const [drawDate, setDrawDate] = useState("");
  const [closeAt, setCloseAt] = useState("");
  const [rates, setRates] = useState<PayoutRates>(round?.payout_rates ?? DEFAULT_RATES);

  useEffect(() => {
    setRates(round?.payout_rates ?? DEFAULT_RATES);
  }, [round?.id]);

  const create = async () => {
    if (!drawDate) return toast.error("เลือกวันออกผล");

    // 1. ตรวจสอบปี (ป้องกันพิมพ์ปีเกิน 4 หลัก เช่น 20266)
    const year = drawDate.split("-")[0];
    if (year.length > 4) return toast.error("ปี ค.ศ. ไม่ถูกต้อง (ห้ามเกิน 4 หลัก)");

    // 2. ดึงเฉพาะ "เวลา" ออกมาให้สะอาด (ป้องกันวันที่ซ้อนกันจน Error)
    const timeOnly = closeAt.includes("T") ? closeAt.split("T")[1].substring(0, 5) : closeAt;

    // 3. รวมร่างวันที่และเวลาแบบ "แช่แข็ง" ไม่ให้โดนบวก 7 ชั่วโมง
    const finalCloseAt = timeOnly ? `${drawDate}T${timeOnly}:00` : null;

    const { error } = await supabase.from("lottery_rounds").insert({
      lottery_type: type,
      draw_date: drawDate,
      close_at: finalCloseAt,
      payout_rates: rates as any,
    });

    if (error) return toast.error(error.message);
    toast.success("สร้างงวดสำเร็จ");
    setDrawDate("");
    setCloseAt("");
    onChanged();
  };

  const saveRates = async () => {
    if (!round) return;
    const { error } = await supabase
      .from("lottery_rounds")
      .update({ payout_rates: rates as any })
      .eq("id", round.id);
    if (error) return toast.error(error.message);
    toast.success("บันทึกอัตราจ่ายแล้ว");
  };

  const toggleStatus = async () => {
    if (!round) return;
    const next = round.status === "open" ? "closed" : "open";
    const { error } = await supabase.from("lottery_rounds").update({ status: next }).eq("id", round.id);
    if (error) return toast.error(error.message);
    toast.success(next === "open" ? "เปิดรับแล้ว" : "ปิดรับแล้ว");
    onChanged();
  };

  return (
    <div className="card-luxe p-4 space-y-3">
      <h3 className="font-bold text-gradient-gold">งวดปัจจุบัน — {LOTTERY_LABEL[type]}</h3>
      {round ? (
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant={round.status === "open" ? "default" : "outline"}>
              {round.status === "open" ? "เปิดรับ" : round.status === "closed" ? "ปิดรับ" : "ออกผลแล้ว"}
            </Badge>
            <span className="text-sm">งวด {new Date(round.draw_date).toLocaleDateString("th-TH")}</span>
            {round.close_at && (
              <span className="text-xs text-muted-foreground">
                ปิดรับ {new Date(round.close_at).toLocaleString("th-TH")}
              </span>
            )}
            {round.status !== "settled" && (
              <Button size="sm" variant="outline" onClick={toggleStatus}>
                {round.status === "open" ? "ปิดรับ" : "เปิดรับ"}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {(Object.keys(BET_LABEL) as BetType[]).map((b) => (
              <div key={b}>
                <label className="text-xs text-muted-foreground">{BET_LABEL[b]} (จ่าย)</label>
                <Input
                  type="number"
                  value={rates[b]}
                  onChange={(e) => setRates({ ...rates, [b]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <Button size="sm" variant="gold" onClick={saveRates}>
            <Save className="h-4 w-4" /> บันทึกอัตราจ่าย
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">ยังไม่มีงวดเปิด — สร้างงวดใหม่</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-muted-foreground">วันออกผล</label>
              <Input
                type="date"
                value={drawDate}
                min="2000-01-01"
                max="9999-12-31"
                onChange={(e) => {
                  const v = e.target.value;
                  // อนุญาตค่าว่าง หรือรูปแบบ YYYY-MM-DD ที่ปีไม่เกิน 4 หลัก และเป็นตัวเลขเท่านั้น
                  if (!v) return setDrawDate("");
                  const [y] = v.split("-");
                  if (!/^\d{1,4}$/.test(y)) return;
                  setDrawDate(v);
                }}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">เวลาปิดรับ (ไม่บังคับ)</label>
              <Input type="datetime-local" value={closeAt} onChange={(e) => setCloseAt(e.target.value)} />
            </div>
          </div>
          <Button variant="gold" onClick={create}>
            <Plus className="h-4 w-4" /> สร้างงวด
          </Button>
        </div>
      )}
    </div>
  );
};

/* ------- เลขอั้น ------- */
const BlockedNumbers = ({ round }: { round: Round }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [num, setNum] = useState("");
  const [bt, setBt] = useState<BetType>("2top");
  const [rate, setRate] = useState<number | "">("");
  const [closed, setClosed] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("lottery_blocked_numbers")
      .select("*")
      .eq("round_id", round.id)
      .order("created_at");
    setRows(data ?? []);
  };
  useEffect(() => {
    load();
  }, [round.id]);

  const add = async () => {
    if (num.length !== BET_DIGITS[bt]) {
      toast.error(`เลข ${BET_DIGITS[bt]} หลัก`);
      return;
    }
    const { error } = await supabase.from("lottery_blocked_numbers").upsert(
      {
        round_id: round.id,
        number: num,
        bet_type: bt,
        custom_payout_rate: rate === "" ? null : Number(rate),
        is_closed: closed,
      },
      { onConflict: "round_id,number,bet_type" },
    );
    if (error) return toast.error(error.message);
    setNum("");
    setRate("");
    setClosed(false);
    load();
  };
  const del = async (id: string) => {
    await supabase.from("lottery_blocked_numbers").delete().eq("id", id);
    load();
  };

  return (
    <div className="card-luxe p-4 space-y-3">
      <h3 className="font-bold text-gradient-gold flex items-center gap-2">
        <Lock className="h-4 w-4" /> เลขอั้น / ปิดรับ
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <div>
          <label className="text-xs">เลข</label>
          <Input value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ""))} maxLength={BET_DIGITS[bt]} />
        </div>
        <div>
          <label className="text-xs">ประเภท</label>
          <Select value={bt} onValueChange={(v) => setBt(v as BetType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(BET_LABEL) as BetType[]).map((b) => (
                <SelectItem key={b} value={b}>
                  {BET_LABEL[b]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs">ราคาจ่ายใหม่</label>
          <Input
            type="number"
            value={rate}
            onChange={(e) => setRate(e.target.value === "" ? "" : Number(e.target.value))}
            placeholder="ว่าง=ใช้เดิม"
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> ปิดรับ
        </label>
        <Button onClick={add} variant="gold">
          <Plus className="h-4 w-4" /> เพิ่ม
        </Button>
      </div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-2 text-sm bg-card/60 rounded p-2">
            <span className="font-mono text-primary font-bold">{r.number}</span>
            <span className="text-xs text-muted-foreground">{BET_LABEL[r.bet_type as BetType]}</span>
            <span className="flex-1 text-xs">{r.is_closed ? "🔒 ปิดรับ" : `จ่าย ${r.custom_payout_rate}`}</span>
            <button onClick={() => del(r.id)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </button>
          </div>
        ))}
        {!rows.length && <p className="text-xs text-muted-foreground">ยังไม่มีเลขอั้น</p>}
      </div>
    </div>
  );
};

/* ------- จำกัดจำนวน ------- */
const NumberLimits = ({ round }: { round: Round }) => {
  const [rows, setRows] = useState<any[]>([]);
  const [num, setNum] = useState("");
  const [bt, setBt] = useState<BetType>("2top");
  const [maxBuyers, setMaxBuyers] = useState<number | "">("");
  const [maxCount, setMaxCount] = useState<number | "">("");

  const load = async () => {
    const { data } = await supabase.from("lottery_number_limits").select("*").eq("round_id", round.id);
    setRows(data ?? []);
  };
  useEffect(() => {
    load();
  }, [round.id]);

  const add = async () => {
    if (num.length !== BET_DIGITS[bt]) {
      toast.error(`เลข ${BET_DIGITS[bt]} หลัก`);
      return;
    }
    const { error } = await supabase.from("lottery_number_limits").upsert(
      {
        round_id: round.id,
        number: num,
        bet_type: bt,
        max_buyers: maxBuyers === "" ? null : Number(maxBuyers),
        max_count: maxCount === "" ? null : Number(maxCount),
      },
      { onConflict: "round_id,number,bet_type" },
    );
    if (error) return toast.error(error.message);
    setNum("");
    setMaxBuyers("");
    setMaxCount("");
    load();
  };
  const del = async (id: string) => {
    await supabase.from("lottery_number_limits").delete().eq("id", id);
    load();
  };

  return (
    <div className="card-luxe p-4 space-y-3">
      <h3 className="font-bold text-gradient-gold flex items-center gap-2">
        <Hash className="h-4 w-4" /> จำกัดจำนวนซื้อต่อเลข
      </h3>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2 items-end">
        <div>
          <label className="text-xs">เลข</label>
          <Input value={num} onChange={(e) => setNum(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div>
          <label className="text-xs">ประเภท</label>
          <Select value={bt} onValueChange={(v) => setBt(v as BetType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(BET_LABEL) as BetType[]).map((b) => (
                <SelectItem key={b} value={b}>
                  {BET_LABEL[b]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs">จำกัด ID (คน)</label>
          <Input
            type="number"
            value={maxBuyers}
            onChange={(e) => setMaxBuyers(e.target.value === "" ? "" : Number(e.target.value))}
          />
        </div>
        <div>
          <label className="text-xs">จำกัดครั้ง</label>
          <Input
            type="number"
            value={maxCount}
            onChange={(e) => setMaxCount(e.target.value === "" ? "" : Number(e.target.value))}
          />
        </div>
        <Button onClick={add} variant="gold">
          <Plus className="h-4 w-4" /> เพิ่ม
        </Button>
      </div>
      <div className="space-y-1">
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-2 text-sm bg-card/60 rounded p-2">
            <span className="font-mono text-primary font-bold">{r.number}</span>
            <span className="text-xs text-muted-foreground">{BET_LABEL[r.bet_type as BetType]}</span>
            <span className="flex-1 text-xs">
              {r.max_buyers ? `≤ ${r.max_buyers} ID ` : ""}
              {r.max_count ? `≤ ${r.max_count} ครั้ง` : ""}
            </span>
            <button onClick={() => del(r.id)}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </button>
          </div>
        ))}
        {!rows.length && <p className="text-xs text-muted-foreground">ยังไม่มีข้อจำกัด</p>}
      </div>
    </div>
  );
};

/* ------- คีย์ผลรางวัล ------- */
const SettleResult = ({ round, onSettled }: { round: Round; onSettled: () => void }) => {
  const [v3, setV3] = useState("");
  const [v2, setV2] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (v3.length !== 3 || v2.length !== 2) {
      toast.error("กรอกผลให้ครบ");
      return;
    }
    if (!confirm(`ยืนยันคีย์ผล: 3 ตัวบน=${v3}, 2 ตัวล่าง=${v2}?`)) return;
    setBusy(true);
    const { data, error } = await supabase.rpc("settle_lottery_round", {
      _round_id: round.id,
      _3top: v3,
      _2bottom: v2,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    const r = data as any;
    toast.success(`คีย์ผลสำเร็จ ผู้ถูก ${r.winners} คน จ่ายรวม ${r.total_payout}฿`);
    onSettled();
  };
  return (
    <div className="card-luxe p-4 space-y-3">
      <h3 className="font-bold text-gradient-gold flex items-center gap-2">
        <Trophy className="h-4 w-4" /> คีย์ผลรางวัล
      </h3>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs">3 ตัวบน</label>
          <Input
            value={v3}
            maxLength={3}
            onChange={(e) => setV3(e.target.value.replace(/\D/g, ""))}
            className="text-center text-2xl tracking-widest font-bold"
          />
        </div>
        <div>
          <label className="text-xs">2 ตัวล่าง</label>
          <Input
            value={v2}
            maxLength={2}
            onChange={(e) => setV2(e.target.value.replace(/\D/g, ""))}
            className="text-center text-2xl tracking-widest font-bold"
          />
        </div>
      </div>
      <Button variant="gold" onClick={submit} disabled={busy}>
        ยืนยันคีย์ผล
      </Button>
    </div>
  );
};

/* ------- คลังประวัติ ------- */
const HistoryArchive = ({
  type,
  rows,
  onDelete,
}: {
  type: LotteryType;
  rows: Round[];
  onDelete: (id: string) => void;
}) => {
  return (
    <div className="card-luxe p-4 space-y-3">
      <h3 className="font-bold text-gradient-gold">คลังประวัติ {LOTTERY_LABEL[type]}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground text-left">
              <th className="p-2">วันที่/เวลา</th>
              <th className="p-2">งวด</th>
              <th className="p-2">สถานะ</th>
              <th className="p-2">ผล (3บน/2ล่าง)</th>
              <th className="p-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-primary/10">
                <td className="p-2 text-xs">{new Date(r.created_at).toLocaleString("th-TH")}</td>
                <td className="p-2">{new Date(r.draw_date).toLocaleDateString("th-TH")}</td>
                <td className="p-2">
                  <Badge variant="outline">{r.status}</Badge>
                </td>
                <td className="p-2 font-mono">
                  {r.result_3top ?? "-"} / {r.result_2bottom ?? "-"}
                </td>
                <td className="p-2 flex gap-2 justify-end">
                  {/* ปุ่มเดิมที่มีอยู่ */}
                  <RoundDetailDialog round={r} />

                  {/* ปุ่มลบที่เพิ่มเข้าไปใหม่ */}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDelete(r.id)}
                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="text-center text-muted-foreground py-6">
                  ยังไม่มีประวัติ
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const RoundDetailDialog = ({ round }: { round: Round }) => {
  const [open, setOpen] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    if (!open) return;
    (async () => {
      const { data: t } = await supabase
        .from("lottery_tickets")
        .select("id,user_id,total_amount,total_payout,status,created_at")
        .eq("round_id", round.id)
        .order("created_at", { ascending: false });
      const ids = (t ?? []).map((x: any) => x.id);
      const { data: it } = ids.length
        ? await supabase
            .from("lottery_ticket_items")
            .select("ticket_id,number,bet_type,amount,payout_rate,is_winner,payout_amount")
            .in("ticket_id", ids)
        : { data: [] as any };
      setTickets(t ?? []);
      setItems(it ?? []);
    })();
  }, [open, round.id]);

  const totalSales = tickets.reduce((s, t) => s + Number(t.total_amount), 0);
  const totalPayout = tickets.reduce((s, t) => s + Number(t.total_payout || 0), 0);
  const winnerCount = tickets.filter((t) => t.status === "won").length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Eye className="h-4 w-4" /> ดูข้อมูลเพิ่มเติม
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>รายละเอียดงวด {new Date(round.draw_date).toLocaleDateString("th-TH")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-2 my-3 text-center">
          <div className="card-luxe p-3">
            <div className="text-xs text-muted-foreground">ยอดขาย</div>
            <div className="font-bold text-lg">{totalSales.toLocaleString()}฿</div>
          </div>
          <div className="card-luxe p-3">
            <div className="text-xs text-muted-foreground">ผู้ถูก</div>
            <div className="font-bold text-lg">{winnerCount}</div>
          </div>
          <div className="card-luxe p-3">
            <div className="text-xs text-muted-foreground">จ่ายรางวัล</div>
            <div className="font-bold text-lg text-success">{totalPayout.toLocaleString()}฿</div>
          </div>
        </div>
        <table className="w-full text-xs">
          <thead>
            <tr className="text-muted-foreground text-left">
              <th className="p-2">เวลา</th>
              <th className="p-2">User</th>
              <th className="p-2">เลข</th>
              <th className="p-2">ประเภท</th>
              <th className="p-2">เงิน</th>
              <th className="p-2">ผล</th>
            </tr>
          </thead>
          <tbody>
            {tickets.flatMap((t) =>
              items
                .filter((i) => i.ticket_id === t.id)
                .map((i, idx) => (
                  <tr key={t.id + idx} className="border-t border-primary/10">
                    <td className="p-2">{new Date(t.created_at).toLocaleString("th-TH")}</td>
                    <td className="p-2 font-mono text-[10px]">{String(t.user_id).slice(0, 8)}</td>
                    <td className="p-2 font-mono text-primary font-bold">{i.number}</td>
                    <td className="p-2">{BET_LABEL[i.bet_type as BetType]}</td>
                    <td className="p-2">{i.amount}฿</td>
                    <td className="p-2">
                      {i.is_winner ? <span className="text-success font-bold">+{i.payout_amount}฿</span> : "-"}
                    </td>
                  </tr>
                )),
            )}
            {!tickets.length && (
              <tr>
                <td colSpan={6} className="text-center text-muted-foreground py-4">
                  ไม่มีบิล
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
};
