import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ArrowUpFromLine, Check, X, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";

type Profile = {
  id: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
};

type Withdraw = {
  id: string;
  user_id: string;
  amount: number;
  bank_name: string;
  account_name: string;
  account_number: string;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  processed_at: string | null;
  created_at: string;
  profile: Profile | null;
};

const STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "รอตรวจสอบ", className: "bg-amber-500/20 text-amber-300 border-amber-400/40" },
  approved: { label: "โอนแล้ว", className: "bg-success/20 text-success border-success/40" },
  rejected: { label: "ปฏิเสธ", className: "bg-destructive/20 text-destructive border-destructive/40" },
};

const TABS: { id: "pending" | "approved" | "rejected" | "all"; label: string }[] = [
  { id: "pending", label: "รอตรวจสอบ" },
  { id: "approved", label: "โอนแล้ว" },
  { id: "rejected", label: "ปฏิเสธ" },
  { id: "all", label: "ทั้งหมด" },
];

export const WithdrawAdmin = ({ onChanged }: { onChanged?: () => void } = {}) => {
  const [tab, setTab] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [list, setList] = useState<Withdraw[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "list_withdraws_admin", status: tab },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setList(((data as any)?.requests ?? []) as Withdraw[]);
      onChanged?.();
    } catch (e: any) {
      toast.error("โหลดคำขอไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [tab]);

  const updateStatus = async (id: string, status: "approved" | "rejected") => {
    setProcessing(id);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "update_withdraw_status", request_id: id, status, admin_note: notes[id] ?? null },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success(status === "approved" ? "ทำเครื่องหมายว่าโอนแล้ว" : "ปฏิเสธคำขอแล้ว — คืนเครดิตให้ลูกค้า");
      load();
    } catch (e: any) {
      toast.error("ดำเนินการไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
    setProcessing(null);
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success("คัดลอกแล้ว"));
  };

  return (
    <div className="card-luxe p-5">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div>
          <h2 className="font-bold text-lg flex items-center gap-2">
            <ArrowUpFromLine className="h-5 w-5 text-primary" /> คำขอถอนเงิน
          </h2>
          <p className="text-xs text-muted-foreground">
            ตรวจยอด โอนเงินเข้าบัญชีลูกค้า แล้วกด "ยืนยันโอนแล้ว"
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> รีเฟรช
        </Button>
      </div>

      <div className="flex gap-1 mb-4 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-smooth ${
              tab === t.id
                ? "bg-gradient-gold text-primary-foreground"
                : "bg-card/40 border border-gold/30 hover:border-primary/60"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-10 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> กำลังโหลด...
        </div>
      ) : list.length === 0 ? (
        <div className="text-center py-10 text-muted-foreground text-sm">
          ไม่พบคำขอ
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((w) => {
            const s = STATUS[w.status] ?? STATUS.pending;
            return (
              <div key={w.id} className="rounded-xl border border-gold/30 bg-card/40 p-4">
                <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
                  <div>
                    <Badge className={s.className}>{s.label}</Badge>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {new Date(w.created_at).toLocaleString("th-TH")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">ยอดถอน</div>
                    <div className="font-display text-2xl font-bold text-gradient-gold">
                      ฿{Number(w.amount).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 mb-3">
                  <div className="rounded-lg bg-background/40 p-3 border border-gold/20">
                    <div className="text-[11px] text-muted-foreground mb-1">ลูกค้า</div>
                    <div className="font-semibold text-sm">
                      {w.profile?.display_name || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {w.profile?.email || w.profile?.phone || w.user_id.slice(0, 8)}
                    </div>
                  </div>

                  <div className="rounded-lg bg-background/40 p-3 border border-primary/30">
                    <div className="text-[11px] text-muted-foreground mb-1">
                      บัญชีรับเงิน
                    </div>
                    <div className="font-semibold text-sm">{w.bank_name}</div>
                    <div className="text-xs">{w.account_name}</div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="font-mono text-base text-gradient-gold">
                        {w.account_number}
                      </div>
                      <button
                        onClick={() => copy(w.account_number)}
                        className="text-muted-foreground hover:text-primary"
                        title="คัดลอกเลขบัญชี"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {w.admin_note && w.status !== "pending" && (
                  <div className="text-xs text-muted-foreground mb-2">
                    หมายเหตุ: {w.admin_note}
                  </div>
                )}

                {w.status === "pending" && (
                  <>
                    <Textarea
                      placeholder="หมายเหตุ (ไม่บังคับ) เช่น เลขอ้างอิง / เหตุผลปฏิเสธ"
                      rows={2}
                      value={notes[w.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [w.id]: e.target.value })}
                      className="mb-2"
                    />
                    <div className="flex gap-2 justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-destructive text-destructive"
                        disabled={processing === w.id}
                        onClick={() => updateStatus(w.id, "rejected")}
                      >
                        <X className="h-4 w-4" /> ปฏิเสธ (คืนเครดิต)
                      </Button>
                      <Button
                        size="sm"
                        variant="gold"
                        disabled={processing === w.id}
                        onClick={() => updateStatus(w.id, "approved")}
                      >
                        {processing === w.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                        ยืนยันโอนแล้ว
                      </Button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
