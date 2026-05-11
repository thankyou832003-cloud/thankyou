import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { vouchers as initVouchers } from "@/data/catalog";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Shield, Package, Users, Hash, Crown, Plus, Minus, Save, TrendingUp, ShoppingBag, Wallet as WalletIcon, ArrowUpFromLine, ShoppingCart, Ticket } from "lucide-react";
import { LotteryAdmin } from "@/components/admin/LotteryAdmin";
import { toast } from "sonner";
import { LuckyDrawAdmin } from "@/components/admin/LuckyDrawAdmin";
import { MembersAdmin } from "@/components/admin/MembersAdmin";
import { ProductsAdmin } from "@/components/admin/ProductsAdmin";
import { PaymentMethodsAdmin } from "@/components/admin/PaymentMethodsAdmin";
import { GachaBoxesAdmin } from "@/components/admin/GachaBoxesAdmin";
import { WithdrawAdmin } from "@/components/admin/WithdrawAdmin";
import { PurchaseOrdersAdmin } from "@/components/admin/PurchaseOrdersAdmin";

type Tab = "stock" | "credits" | "board" | "gacha" | "stats" | "products" | "payments" | "withdraws" | "orders" | "lottery";

const tabs: { id: Tab; label: string; icon: typeof Package }[] = [
  { id: "stats", label: "ภาพรวม", icon: TrendingUp },
  { id: "products", label: "สินค้า & รหัสบัตร", icon: Package },
  { id: "orders", label: "คำสั่งซื้อ (โอน)", icon: ShoppingCart },
  { id: "payments", label: "ช่องทางชำระเงิน", icon: WalletIcon },
  { id: "withdraws", label: "คำขอถอนเงิน", icon: ArrowUpFromLine },
  { id: "credits", label: "จัดการสมาชิก", icon: Users },
  { id: "board", label: "เบอร์เงิน", icon: Hash },
  { id: "gacha", label: "กล่องสุ่ม", icon: Crown },
  { id: "lottery", label: "หวย", icon: Ticket },
];

const Admin = () => {
  const [tab, setTab] = useState<Tab>("stats");
  const [vouchers, setVouchers] = useState(initVouchers);
  const [pendingWithdraws, setPendingWithdraws] = useState(0);
  const [pendingOrders, setPendingOrders] = useState(0);
  const [overview, setOverview] = useState<{
    sales_today: number; members_total: number; vouchers_left: number;
    pending_orders: number; gacha_today: number; win_rate: number;
  } | null>(null);

  const loadPendingCounts = async () => {
    try {
      const [w, o] = await Promise.all([
        supabase.functions.invoke("board-admin", { body: { action: "count_pending_withdraws" } }),
        supabase.functions.invoke("board-admin", { body: { action: "count_pending_purchase_orders" } }),
      ]);
      if (w.data && typeof (w.data as any).count === "number") setPendingWithdraws((w.data as any).count);
      if (o.data && typeof (o.data as any).count === "number") setPendingOrders((o.data as any).count);
    } catch (e) {
      // silent
    }
  };

  const loadOverview = async () => {
    const { data } = await supabase.functions.invoke("board-admin", { body: { action: "get_admin_overview" } });
    if (data && !(data as any).error) setOverview(data as any);
  };

  useEffect(() => {
    loadPendingCounts();
    loadOverview();
    const id = setInterval(() => { loadPendingCounts(); loadOverview(); }, 30000);
    return () => clearInterval(id);
  }, [tab]);

  const [boardPrice20, setBoardPrice20] = useState(20);
  const [boardPrice100, setBoardPrice100] = useState(100);
  const [boardPrize20, setBoardPrize20] = useState(1000);
  const [boardPrize100, setBoardPrize100] = useState(6000);
  const [userId, setUserId] = useState("");
  const [adjustAmt, setAdjustAmt] = useState(100);

  return (
    <Layout>
      <section className="container py-10">
        <div className="flex items-center gap-3 mb-8">
          <Shield className="h-9 w-9 text-primary glow-gold-sm rounded-full" />
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-gradient-gold">หลังบ้าน Admin</h1>
            <p className="text-sm text-muted-foreground">จัดการสต็อก เครดิต ราคา และกิจกรรมทั้งหมด</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
          {/* Sidebar */}
          <aside className="card-luxe p-2 h-fit lg:sticky lg:top-20">
            <nav className="grid grid-cols-2 lg:grid-cols-1 gap-1">
              {tabs.map((t) => (
                <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-smooth text-left ${tab === t.id ? "bg-gradient-gold text-primary-foreground" : "hover:bg-primary/10 text-foreground"}`}>
                  <t.icon className="h-4 w-4" />
                  <span className="flex-1">{t.label}</span>
                  {((t.id === "withdraws" && pendingWithdraws > 0) || (t.id === "orders" && pendingOrders > 0)) && (
                    <Badge className="bg-destructive text-destructive-foreground border-0 h-5 min-w-5 px-1.5 text-[10px] font-bold animate-pulse">
                      {(() => {
                        const n = t.id === "withdraws" ? pendingWithdraws : pendingOrders;
                        return n > 99 ? "99+" : n;
                      })()}
                    </Badge>
                  )}
                </button>
              ))}
            </nav>
          </aside>

          <div className="space-y-4">
            {tab === "stats" && (
              <div className="grid gap-4 md:grid-cols-3">
                {[
                  { label: "ยอดขายวันนี้", value: `฿${(overview?.sales_today ?? 0).toLocaleString()}`, icon: ShoppingBag },
                  { label: "สมาชิกทั้งหมด", value: (overview?.members_total ?? 0).toLocaleString(), icon: Users },
                  { label: "บัตรคงเหลือ", value: (overview?.vouchers_left ?? 0).toLocaleString(), icon: Package },
                  { label: "ออเดอร์รอตรวจ", value: (overview?.pending_orders ?? 0).toLocaleString(), icon: Hash },
                  { label: "สุ่มกล่องวันนี้", value: `${(overview?.gacha_today ?? 0).toLocaleString()} ครั้ง`, icon: Crown },
                  { label: "Win Rate", value: `${overview?.win_rate ?? 0}%`, icon: TrendingUp },
                ].map((s, i) => (
                  <div key={i} className="card-luxe p-5">
                    <s.icon className="h-6 w-6 text-primary mb-2" />
                    <div className="text-xs text-muted-foreground">{s.label}</div>
                    <div className="font-display text-2xl font-bold text-gradient-gold mt-1">{s.value}</div>
                  </div>
                ))}
              </div>
            )}

            {tab === "products" && <ProductsAdmin />}

            {tab === "payments" && <PaymentMethodsAdmin />}

            {tab === "withdraws" && <WithdrawAdmin onChanged={loadPendingCounts} />}

            {tab === "orders" && <PurchaseOrdersAdmin onChanged={loadPendingCounts} />}

            {tab === "credits" && <MembersAdmin />}

            {tab === "board" && <LuckyDrawAdmin />}

            {tab === "gacha" && <GachaBoxesAdmin />}

            {tab === "lottery" && <LotteryAdmin />}
          </div>
        </div>
      </section>
    </Layout>
  );
};
export default Admin;
