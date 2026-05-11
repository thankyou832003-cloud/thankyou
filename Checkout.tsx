import { Layout } from "@/components/Layout";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { Trash2, Plus, Minus, ShoppingBag } from "lucide-react";

const Cart = () => {
  const { items, remove, setQty, subtotal, feeTotal, total, clear } = useCart();

  if (items.length === 0) {
    return (
      <Layout>
        <section className="container py-20 text-center">
          <ShoppingBag className="h-20 w-20 mx-auto text-muted-foreground mb-4" />
          <h1 className="font-display text-3xl font-bold mb-3">ตะกร้าว่างเปล่า</h1>
          <p className="text-muted-foreground mb-6">เลือกสินค้าจากหน้าหลักได้เลย</p>
          <Link to="/vouchers"><Button variant="gold" size="lg">เลือกซื้อบัตร</Button></Link>
        </section>
      </Layout>
    );
  }

  return (
    <Layout>
      <section className="container py-12">
        <h1 className="font-display text-4xl font-bold text-gradient-gold mb-8">ตะกร้าสินค้า</h1>

        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            {items.map((i) => (
              <div key={i.id} className="card-luxe p-4 flex items-center gap-4">
                <div className="h-14 w-14 rounded-lg bg-gradient-gold-soft border border-gold flex items-center justify-center text-2xl shrink-0">
                  {i.type === "voucher" ? "💳" : "🎮"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground truncate">{i.name}</div>
                  <div className="text-sm text-primary font-bold">฿{i.price.toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="luxe" size="icon" className="h-8 w-8" onClick={() => setQty(i.id, i.qty - 1)}><Minus className="h-3 w-3" /></Button>
                  <span className="w-8 text-center font-bold">{i.qty}</span>
                  <Button variant="luxe" size="icon" className="h-8 w-8" onClick={() => setQty(i.id, i.qty + 1)}><Plus className="h-3 w-3" /></Button>
                </div>
                <Button variant="ghost" size="icon" onClick={() => remove(i.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
            <Button variant="ghost" size="sm" onClick={clear} className="text-destructive">ล้างตะกร้า</Button>
          </div>

          <aside className="card-luxe p-6 h-fit lg:sticky lg:top-20">
            <h2 className="font-display text-xl font-bold mb-4">สรุปคำสั่งซื้อ</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-muted-foreground">ราคาสินค้า</span><span>฿{subtotal.toLocaleString()}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">ค่าธรรมเนียม</span><span>{feeTotal > 0 ? `฿${feeTotal.toLocaleString()}` : "ฟรี"}</span></div>
              <div className="border-t border-gold/30 pt-2 mt-2 flex justify-between font-bold text-lg">
                <span>ยอดชำระรวม</span>
                <span className="text-gradient-gold text-2xl">฿{total.toLocaleString()}</span>
              </div>
            </div>
            <Link to="/checkout" className="block mt-6">
              <Button variant="gold" size="lg" className="w-full">ดำเนินการชำระเงิน</Button>
            </Link>
            <p className="text-xs text-center text-muted-foreground mt-3">รหัสบัตรจะส่งให้ทันทีหลังชำระสำเร็จ</p>
          </aside>
        </div>
      </section>
    </Layout>
  );
};
export default Cart;
