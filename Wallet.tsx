import { Layout } from "@/components/Layout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import voucherImg from "@/assets/voucher-card.jpg";
import { Sparkles, Loader2, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useCart } from "@/context/CartContext";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  available: number;
  service_fee?: number;
};

const Vouchers = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const { add } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: { action: "public_list_vouchers" },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setProducts(((data as any)?.products ?? []) as Product[]);
    } catch (e: any) {
      toast.error("โหลดสินค้าไม่สำเร็จ: " + (e?.message ?? "unknown"));
      setProducts([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const buy = async (p: Product) => {
    if (!user) {
      nav("/login");
      return;
    }
    if (p.available < 1) return toast.error("สินค้าหมด");
    add({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      image: p.image_url || undefined,
      type: "voucher",
      service_fee: Number(p.service_fee ?? 0),
    });
    nav("/checkout");
  };

  return (
    <Layout>
      <section className="container py-12">
        <div className="text-center mb-10">
          <Badge className="bg-primary/15 text-primary border-gold mb-3">บัตรเงินสดออนไลน์</Badge>
          <h1 className="font-display text-xl md:text-5xl font-bold text-gradient-gold mb-1">
            บัตรทรูมันนี่ & พาร์ทเนอร์
          </h1>
          <p className="text-muted-foreground">ส่งรหัสทันทีหลังชำระด้วยเครดิต</p>
        </div>

        {loading ? (
          <div className="flex justify-center py-20 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin mr-2" /> กำลังโหลด...
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">ยังไม่มีสินค้าเปิดขาย</div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3 px-2">
            {products.map((v) => {
              const out = v.available < 1;
              const low = !out && v.available < 5;

              return (
                <div
                  key={v.id}
                  className="card-luxe-hover overflow-hidden group p-2 flex flex-col h-full relative border border-white/5 rounded-2xl bg-card/50 shadow-lg"
                >
                  {/* รูปภาพ Aspect-Video */}
                  <div className="relative aspect-video overflow-hidden rounded-xl mb-2">
                    <img
                      src={v.image_url || "/placeholder.svg"}
                      alt={v.name}
                      className="h-full w-full object-cover transition-smooth group-hover:scale-110"
                    />
                    {low && (
                      <span className="absolute top-2 right-2 bg-destructive text-[10px] text-white px-2 py-0.5 rounded-full font-bold shadow-md">
                        เหลือน้อย
                      </span>
                    )}
                    {out && (
                      <span className="absolute top-2 right-2 bg-muted text-[10px] text-white px-2 py-0.5 rounded-full font-bold shadow-md">
                        หมด
                      </span>
                    )}
                  </div>

                  {/* ข้อมูลสินค้า */}
                  <div className="flex flex-col flex-grow justify-between gap-1 px-1">
                    <div>
                      <p className="text-[9px] text-primary/90 font-medium">บัตรเงินสดทรูมันนี่</p>
                      <h3 className="font-display text-[13px] font-bold text-foreground line-clamp-1 leading-tight">
                        {v.name}
                      </h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">คงเหลือ {v.available} ใบ</p>
                    </div>

                    {/* ราคาและปุ่มซื้อแบบใหม่ */}
                    <div className="flex items-end justify-between mt-1 pb-1">
                      <div>
                        <p className="text-[9px] text-muted-foreground leading-none">ราคา</p>
                        <p className="font-display text-[14px] font-bold text-gradient-gold">
                          {Number(v.price).toLocaleString()}.-
                        </p>
                      </div>

                      <button
                        onClick={() => buy(v)}
                        disabled={out || buying === v.id}
                        className="h-8 flex items-center gap-1.5 px-3 bg-primary/20 hover:bg-primary rounded-xl transition-all active:scale-95 group/btn shadow-inner"
                      >
                        {buying === v.id ? (
                          <div className="w-4 h-4 border-2 border-primary border-t-transparent animate-spin rounded-full" />
                        ) : (
                          <>
                            <ShoppingCart className="w-4 h-4 text-primary group-hover/btn:text-black transition-colors" />
                            <span className="text-[11px] font-black text-primary group-hover/btn:text-black whitespace-nowrap">
                              ซื้อเลย
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </Layout>
  );
};

export default Vouchers;
