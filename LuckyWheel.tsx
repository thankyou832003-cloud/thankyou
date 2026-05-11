import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, ShoppingCart, Check, X, RefreshCw, ExternalLink } from "lucide-react";
import { toast } from "sonner";

type PO = {
  id: string;
  user_id: string;
  items: any[];
  total: number;
  slip_url: string | null;
  status: "pending" | "approved" | "rejected";
  admin_note: string | null;
  created_at: string;
  profile: { display_name: string | null; email: string | null; phone: string | null } | null;
};

const STATUS: Record<string, { label: string; cls: string }> = {
  pending: { label: "รอตรวจสอบ", cls: "bg-amber-500/20 text-amber-300 border-amber-400/40" },
  approved: { label: "อนุมัติแล้ว", cls: "bg-success/20 text-success border-success/40" },
  rejected: { label: "ปฏิเสธ", cls: "bg-destructive/20 text-destructive border-destructive/40" },
};

const TABS = [
  { id: "pending", label: "รอตรวจสอบ" },
  { id: "approved", label: "อนุมัติแล้ว" },
  { id: "rejected", label: "ปฏิเสธ" },
  { id: "all", label: "ทั้งหมด" },
] as const;

export const PurchaseOrdersAdmin = ({ onChanged }: { onChanged?: () => void } = {}) => {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("pending");
  const [list, setList] = useState<PO[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "list_purchase_orders_admin", status: tab },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setList(((data as any)?.orders ?? []) as PO[]);
      onChanged?.();
    } catch (e: any) {
      toast.error("โหลดคำสั่งซื้อไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [tab]);

  const approve = async (id: string) => {
    setProcessing(id);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "approve_purchase_order", order_id: id },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("อนุมัติแล้ว — ส่งรหัสบัตรให้ลูกค้าเรียบร้อย");
      load();
    } catch (e: any) {
      toast.error("อนุมัติไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
    setProcessing(null);
  };

  const reject = async (id: string) => {
    setProcessing(id);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "reject_purchase_order", order_id: id, admin_note: notes[id] ?? null },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      toast.success("ปฏิเสธคำสั่งซื้อแล้ว");
      load();
    } catch (e: any) {
      toast.error("ปฏิเสธไม่สำเร็จ: " + (e?.message ?? "unknown"));
    }
    setProcessing(null);
  };

  return (
    <div className="card-luxe p-5">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div>
          <h2 className="font-bold text-lg flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" /> คำสั่งซื้อแบบโอน
          </h2>
          <p className="text-xs text-muted-foreground">ตรวจสลิปและอนุมัติเพื่อจ่ายรหัสบัตรอัตโนมัติ</p>
        </div>
        <Button size="sm" variant="outline" onClick={load}><RefreshCw className="h-3.5 w-3.5" /> รีเฟรช</Button>
      </div>

      <div className="flex gap-1 mb-4 flex-wrap">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-smooth ${
              tab === t.id ? "bg-gradient-gold text-primary-foreground" : "bg-card/40 border border-gold/30 hover:border-primary/60"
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
        <div className="text-center py-10 text-muted-foreground text-sm">ไม่พบคำสั่งซื้อ</div>
      ) : (
        <div className="space-y-3">
          {list.map((o) => {
            const s = STATUS[o.status] ?? STATUS.pending;
            return (
              <div key={o.id} className="rounded-xl border border-gold/30 bg-card/40 p-4">
                <div className="flex items-start justify-between flex-wrap gap-3 mb-3">
                  <div>
                    <Badge className={s.cls}>{s.label}</Badge>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {new Date(o.created_at).toLocaleString("th-TH")} • #{o.id.slice(0, 8)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-muted-foreground">ยอดที่โอน</div>
                    <div className="font-display text-2xl font-bold text-gradient-gold">
                      ฿{Number(o.total).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_auto] mb-3">
                  <div className="rounded-lg bg-background/40 p-3 border border-gold/20">
                    <div className="text-[11px] text-muted-foreground mb-1">ลูกค้า</div>
                    <div className="font-semibold text-sm">{o.profile?.display_name || "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {o.profile?.email || o.profile?.phone || o.user_id.slice(0, 8)}
                    </div>
                    <div className="mt-2 space-y-0.5 text-xs">
                      {o.items.map((it: any, idx: number) => (
                        <div key={idx} className="flex justify-between">
                          <span>{it.name} × {it.qty}</span>
                          <span className="text-muted-foreground">฿{(Number(it.price) * Number(it.qty)).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {o.slip_url && (
                    <a
                      href={o.slip_url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-lg overflow-hidden border border-primary/40 hover:border-primary transition-smooth relative group"
                      title="คลิกเพื่อดูเต็ม"
                    >
                      <img src={o.slip_url} alt="สลิป" className="w-32 h-32 object-cover" />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-smooth">
                        <ExternalLink className="h-5 w-5 text-primary" />
                      </div>
                    </a>
                  )}
                </div>

                {o.admin_note && o.status !== "pending" && (
                  <div className="text-xs text-muted-foreground mb-2">หมายเหตุ: {o.admin_note}</div>
                )}

                {o.status === "pending" && (
                  <>
                    <Textarea
                      placeholder="หมายเหตุ (ไม่บังคับ) เช่น เหตุผลปฏิเสธ"
                      rows={2}
                      value={notes[o.id] ?? ""}
                      onChange={(e) => setNotes({ ...notes, [o.id]: e.target.value })}
                      className="mb-2"
                    />
                    <div className="flex gap-2 justify-end">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-destructive text-destructive"
                        disabled={processing === o.id}
                        onClick={() => reject(o.id)}
                      >
                        <X className="h-4 w-4" /> ปฏิเสธ
                      </Button>
                      <Button
                        size="sm"
                        variant="gold"
                        disabled={processing === o.id}
                        onClick={() => approve(o.id)}
                      >
                        {processing === o.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        อนุมัติ + ส่งรหัส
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
