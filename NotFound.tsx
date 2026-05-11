import { Layout } from "@/components/Layout";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, Eye, EyeOff, Loader2, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";

type Item = {
  id: string;
  pin: string;
  serial: string | null;
  used_at: string | null;
  product: { name: string; image_url: string | null } | null;
};

const MyVouchers = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("voucher_codes")
        .select("id, pin, serial, used_at, products(name, image_url)")
        .eq("used_by", user.id)
        .order("used_at", { ascending: false });
      if (!error) {
        setItems(
          (data ?? []).map((d: any) => ({
            id: d.id,
            pin: d.pin,
            serial: d.serial,
            used_at: d.used_at,
            product: d.products,
          })),
        );
      }
      setLoading(false);
    })();
  }, [user]);

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("คัดลอกแล้ว");
  };

  return (
    <Layout>
      <section className="container py-12 max-w-3xl">
        <div className="flex items-center gap-3 mb-8">
          <Ticket className="h-8 w-8 text-primary" />
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-gradient-gold">
              บัตรของฉัน
            </h1>
            <p className="text-sm text-muted-foreground">
              รหัสบัตรที่คุณได้รับจากการซื้อและการสุ่มรางวัล
            </p>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> กำลังโหลด...
          </div>
        ) : items.length === 0 ? (
          <div className="card-luxe p-10 text-center">
            <Ticket className="h-12 w-12 mx-auto text-muted-foreground mb-3 opacity-50" />
            <p className="text-muted-foreground mb-4">
              ยังไม่มีบัตรในบัญชีของคุณ
            </p>
            <Link to="/vouchers">
              <Button variant="gold">เลือกซื้อบัตร</Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((it) => {
              const visible = show[it.id];
              return (
                <div key={it.id} className="card-luxe p-5">
                  <div className="flex items-center gap-4 flex-wrap">
                    {it.product?.image_url ? (
                      <img
                        src={it.product.image_url}
                        alt={it.product.name}
                        className="h-14 w-14 rounded-lg object-cover border border-gold/40"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-lg bg-gradient-gold-soft border border-gold/40 flex items-center justify-center text-2xl">
                        💳
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold">
                        {it.product?.name ?? "บัตร"}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        ได้รับเมื่อ{" "}
                        {it.used_at
                          ? new Date(it.used_at).toLocaleString("th-TH")
                          : "-"}
                      </div>
                    </div>
                    <Badge className="bg-success/20 text-success border-success/40">
                      พร้อมใช้
                    </Badge>
                  </div>

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    <div className="rounded-lg border border-gold/30 bg-card/40 p-3">
                      <div className="flex items-center justify-between">
                        <div className="text-xs text-muted-foreground">PIN</div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setShow((s) => ({ ...s, [it.id]: !s[it.id] }))
                          }
                        >
                          {visible ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                      <div className="font-mono font-bold text-lg tracking-wider mt-1">
                        {visible ? it.pin : "•".repeat(it.pin.length)}
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-2 w-full"
                        onClick={() => copy(it.pin)}
                      >
                        <Copy className="h-3.5 w-3.5" /> คัดลอก
                      </Button>
                    </div>
                    {it.serial && (
                      <div className="rounded-lg border border-gold/30 bg-card/40 p-3">
                        <div className="text-xs text-muted-foreground">
                          Serial
                        </div>
                        <div className="font-mono font-bold text-lg tracking-wider mt-1">
                          {it.serial}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-2 w-full"
                          onClick={() => copy(it.serial!)}
                        >
                          <Copy className="h-3.5 w-3.5" /> คัดลอก
                        </Button>
                      </div>
                    )}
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

export default MyVouchers;
