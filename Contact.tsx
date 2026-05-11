import { Layout } from "@/components/Layout";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  QrCode, Wallet, CheckCircle2, Copy, Eye, EyeOff, Loader2,
  Landmark, Upload, ArrowLeft, Clock, AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { PromptPayQR } from "@/components/PromptPayQR";



type Step = "method" | "pay" | "done";
type Method = "wallet" | "transfer";

type BankAcct = { id?: string; bank_name: string; account_name: string; account_number: string };
type PaymentSettings = { promptpay_id: string; qr_image_url: string; qr_label: string; banks: BankAcct[] };

type DeliveredCode = { name: string; pin?: string; serial?: string };

const Checkout = () => {
  const { items, subtotal, feeTotal, total, clear } = useCart();
  const { user } = useAuth();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [method, setMethod] = useState<Method>("wallet");
  const [step, setStep] = useState<Step>("method");
  const [loading, setLoading] = useState(false);
  const [showCodes, setShowCodes] = useState(true);
  const [codes, setCodes] = useState<DeliveredCode[]>([]);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [pmt, setPmt] = useState<PaymentSettings>({ promptpay_id: "", qr_image_url: "", qr_label: "PromptPay", banks: [] });
  const [selectedBankIdx, setSelectedBankIdx] = useState<number>(0);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState<string>("");

  useEffect(() => {
    if (items.length === 0 && step !== "done") nav("/cart");
  }, [items.length, step, nav]);

  // Load wallet + payment methods
  useEffect(() => {
    (async () => {
      if (!user) return;
      const [{ data: wallet }, { data: settings }] = await Promise.all([
        supabase.from("wallets").select("balance").eq("user_id", user.id).maybeSingle(),
        supabase.from("settings").select("value").eq("key", "payment_methods").maybeSingle(),
      ]);
      setWalletBalance(Number(wallet?.balance ?? 0));
      const v = (settings?.value as any) ?? {};
      setPmt({
        promptpay_id: v.promptpay_id ?? "",
        qr_image_url: v.qr_image_url ?? "",
        qr_label: v.qr_label ?? "PromptPay",
        banks: Array.isArray(v.banks) ? v.banks : [],
      });
    })();
  }, [user]);

  const onPickSlip = (f: File | null) => {
    setSlipFile(f);
    if (f) {
      const url = URL.createObjectURL(f);
      setSlipPreview(url);
    } else {
      setSlipPreview("");
    }
  };

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("คัดลอกแล้ว");
  };

  // Pay with wallet credits — calls purchase_product RPC for each cart item
  const payWithWallet = async () => {
    if (!user) return;
    if (walletBalance < total) {
      toast.error("เครดิตไม่พอ", { description: `คงเหลือ ฿${walletBalance.toLocaleString()} • ต้องการ ฿${total.toLocaleString()}` });
      return;
    }
    setLoading(true);
    const delivered: DeliveredCode[] = [];
    try {
      for (const it of items) {
        const { data, error } = await supabase.rpc("purchase_product", {
          _product_id: it.id,
          _qty: it.qty,
        });
        if (error) throw error;
        const row = (data as any[])?.[0];
        const itemCodes = (row?.codes as any[]) ?? [];
        for (const c of itemCodes) {
          delivered.push({ name: c.name ?? it.name, pin: c.pin, serial: c.serial });
        }
        if (itemCodes.length === 0) delivered.push({ name: it.name });
      }
      setCodes(delivered);
      setStep("done");
      toast.success("ชำระเงินสำเร็จ!", { description: "รหัสบัตรของคุณพร้อมใช้งานแล้ว" });
    } catch (e: any) {
      toast.error("ชำระเงินไม่สำเร็จ: " + (e?.message ?? "unknown"));
    } finally {
      setLoading(false);
    }
  };

  // Pay by bank transfer — upload slip then create purchase_order for admin review
  const payWithTransfer = async () => {
    if (!user) return;
    if (!slipFile) {
      toast.error("กรุณาแนบสลิปการโอน");
      return;
    }
    if (pmt.banks.length === 0) {
      toast.error("ระบบยังไม่ได้ตั้งค่าบัญชีธนาคาร กรุณาติดต่อแอดมิน");
      return;
    }
    setLoading(true);
    try {
      const ext = slipFile.name.split(".").pop() || "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("slips").upload(path, slipFile, {
        cacheControl: "3600", upsert: false,
      });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("slips").getPublicUrl(path);

      const { data, error } = await supabase.functions.invoke("board-admin", {
        body: {
          action: "create_purchase_transfer",
          items: items.map((i) => ({ product_id: i.id, qty: i.qty })),
          slip_url: pub.publicUrl,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      setPendingMessage(`คำสั่งซื้อของคุณกำลังรอแอดมินตรวจสอบสลิป (เลขที่ #${(data as any).order.id.slice(0, 8)}) เมื่ออนุมัติแล้วรหัสบัตรจะเข้าหน้า "บัตรของฉัน" ทันที`);
      setStep("done");
      toast.success("ส่งคำสั่งซื้อแล้ว", { description: "แอดมินจะตรวจสอบและส่งรหัสบัตรให้ภายในไม่นาน" });
    } catch (e: any) {
      toast.error("ส่งคำสั่งซื้อไม่สำเร็จ: " + (e?.message ?? "unknown"));
    } finally {
      setLoading(false);
    }
  };

  const confirmPay = () => (method === "wallet" ? payWithWallet() : payWithTransfer());

  if (!user) {
    return (
      <Layout>
        <section className="container py-20 text-center">
          <p className="text-muted-foreground mb-4">กรุณาเข้าสู่ระบบก่อนทำรายการ</p>
          <Link to="/login"><Button variant="gold">เข้าสู่ระบบ</Button></Link>
        </section>
      </Layout>
    );
  }

  const selectedBank = pmt.banks[selectedBankIdx];

  return (
    <Layout>
      <section className="container py-12 max-w-3xl">
        <h1 className="font-display text-4xl font-bold text-gradient-gold mb-8 text-center">ชำระเงิน</h1>

        {step === "method" && (
          <div className="card-luxe p-6 md:p-8 space-y-6">
            <div>
              <h2 className="font-bold text-lg mb-3">เลือกวิธีชำระเงิน</h2>
              <div className="grid gap-3 md:grid-cols-2">
                <button
                  onClick={() => setMethod("wallet")}
                  className={`flex items-center gap-3 rounded-xl p-4 border-2 transition-smooth text-left ${
                    method === "wallet" ? "border-primary bg-gradient-gold-soft glow-gold-sm" : "border-gold/40 hover:border-primary"
                  }`}
                >
                  <Wallet className="h-8 w-8 text-primary" />
                  <div className="flex-1">
                    <div className="font-bold">เครดิตในวอลเล็ต</div>
                    <div className="text-xs text-muted-foreground">คงเหลือ ฿{walletBalance.toLocaleString()}</div>
                    <div className="text-[11px] text-success mt-0.5">ส่งรหัสทันที</div>
                  </div>
                </button>
                <button
                  onClick={() => setMethod("transfer")}
                  className={`flex items-center gap-3 rounded-xl p-4 border-2 transition-smooth text-left ${
                    method === "transfer" ? "border-primary bg-gradient-gold-soft glow-gold-sm" : "border-gold/40 hover:border-primary"
                  }`}
                >
                  <Landmark className="h-8 w-8 text-primary" />
                  <div className="flex-1">
                    <div className="font-bold">โอนผ่านธนาคาร / QR</div>
                    <div className="text-xs text-muted-foreground">{pmt.banks.length} บัญชี</div>
                    <div className="text-[11px] text-amber-400 mt-0.5">รอแอดมินตรวจสลิป</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-gold/30 bg-card/40 p-4">
              <div className="text-sm font-semibold mb-2">สรุปคำสั่งซื้อ</div>
              <div className="space-y-1 text-sm">
                {items.map((i) => (
                  <div key={i.id} className="flex justify-between">
                    <span className="text-muted-foreground">
                      {i.name} × {i.qty}
                      {i.service_fee ? ` (+ค่าธรรมเนียม ฿${i.service_fee.toLocaleString()}/ชิ้น)` : ""}
                    </span>
                    <span>฿{((i.price + (i.service_fee ?? 0)) * i.qty).toLocaleString()}</span>
                  </div>
                ))}
                <div className="border-t border-gold/20 pt-2 mt-2 space-y-1">
                  <div className="flex justify-between text-muted-foreground"><span>ราคาสินค้า</span><span>฿{subtotal.toLocaleString()}</span></div>
                  <div className="flex justify-between text-muted-foreground"><span>ค่าธรรมเนียม</span><span>{feeTotal > 0 ? `+ ฿${feeTotal.toLocaleString()}` : "ฟรี"}</span></div>
                  <div className="flex justify-between font-bold pt-1 border-t border-gold/20">
                    <span>ยอดชำระรวม</span>
                    <span className="text-gradient-gold">฿{total.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-gold/30">
              <div>
                <div className="text-sm text-muted-foreground">ยอดชำระ</div>
                <div className="font-display text-3xl font-bold text-gradient-gold">฿{total.toLocaleString()}</div>
              </div>
              <Button variant="gold" size="lg" onClick={() => setStep("pay")}>ถัดไป</Button>
            </div>
          </div>
        )}

        {step === "pay" && (
          <div className="card-luxe p-6 md:p-8 space-y-5">
            <Button variant="ghost" size="sm" onClick={() => setStep("method")} className="-ml-2">
              <ArrowLeft className="h-4 w-4" /> ย้อนกลับ
            </Button>

            {method === "wallet" ? (
              <div className="text-center py-4">
                <Wallet className="h-16 w-16 mx-auto text-primary mb-3" />
                <h3 className="font-display text-xl font-bold">ยืนยันการตัดเครดิต</h3>
                <p className="text-3xl font-bold text-gradient-gold my-2">฿{total.toLocaleString()}</p>
                <p className="text-sm text-muted-foreground mb-6">
                  เครดิตคงเหลือหลังตัด: ฿{(walletBalance - total).toLocaleString()}
                </p>
                <Button variant="gold" size="xl" onClick={confirmPay} disabled={loading} className="w-full max-w-sm">
                  {loading ? <><Loader2 className="h-5 w-5 animate-spin" /> กำลังตัดเครดิต...</> : "ยืนยันการชำระเงิน"}
                </Button>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="font-display text-xl font-bold mb-3 flex items-center gap-2">
                    <Landmark className="h-5 w-5 text-primary" /> โอนเงินไปยังบัญชี
                  </h3>

                  {pmt.banks.length === 0 ? (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/40 p-4 text-sm">
                      ระบบยังไม่ได้ตั้งค่าบัญชีรับโอน กรุณาติดต่อแอดมิน หรือเลือกชำระด้วยเครดิต
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-2 mb-3">
                        {pmt.banks.map((b, idx) => (
                          <button
                            key={idx}
                            onClick={() => setSelectedBankIdx(idx)}
                            className={`text-left rounded-xl p-3 border-2 transition-smooth ${
                              selectedBankIdx === idx ? "border-primary bg-gradient-gold-soft" : "border-gold/30 hover:border-primary/60"
                            }`}
                          >
                            <div className="text-xs text-muted-foreground">{b.bank_name}</div>
                            <div className="font-semibold">{b.account_name}</div>
                            <div className="font-mono text-lg text-gradient-gold">{b.account_number}</div>
                          </button>
                        ))}
                      </div>

                      {selectedBank && (
                        <div className="flex items-center gap-2 mb-4">
                          <Button variant="luxe" size="sm" onClick={() => copy(selectedBank.account_number)}>
                            <Copy className="h-3.5 w-3.5" /> คัดลอกเลขบัญชี
                          </Button>
                          <Badge variant="outline" className="text-amber-400 border-amber-400/40">
                            ยอดที่ต้องโอน ฿{total.toLocaleString()}
                          </Badge>
                        </div>
                      )}

                      {pmt.promptpay_id ? (
                        <div className="rounded-xl border border-gold/30 bg-background/30 p-3 mb-4">
                          <PromptPayQR
                            target={pmt.promptpay_id.replace(/\D/g, "")}
                            amount={total}
                            size={220}
                            label={pmt.qr_label || "PromptPay — สแกนจ่ายตามยอด"}
                          />
                        </div>
                      ) : pmt.qr_image_url ? (
                        <div className="rounded-xl border border-gold/30 bg-background/30 p-3 mb-4 text-center">
                          <div className="font-bold text-sm mb-2">{pmt.qr_label}</div>
                          <div className="mx-auto max-w-[240px] aspect-square rounded-lg overflow-hidden bg-white p-2 border border-gold/40">
                            <img src={pmt.qr_image_url} alt="QR" className="w-full h-full object-contain" />
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </div>

                <div>
                  <label className="text-sm font-semibold mb-2 block">แนบสลิปการโอนเงิน *</label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onPickSlip(e.target.files?.[0] ?? null)}
                  />
                  {slipPreview ? (
                    <div className="space-y-2">
                      <img src={slipPreview} alt="สลิป" className="rounded-xl max-h-72 mx-auto border border-gold/30" />
                      <Button variant="outline" size="sm" onClick={() => onPickSlip(null)} className="w-full">
                        เปลี่ยนรูปสลิป
                      </Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileRef.current?.click()}
                      className="w-full rounded-xl border-2 border-dashed border-gold/40 p-8 text-center hover:border-primary transition-smooth"
                    >
                      <Upload className="h-8 w-8 mx-auto text-primary mb-2" />
                      <div className="text-sm font-semibold">แตะเพื่อแนบรูปสลิป</div>
                      <div className="text-xs text-muted-foreground mt-1">รองรับ JPG, PNG</div>
                    </button>
                  )}
                </div>

                <Button
                  variant="gold"
                  size="xl"
                  onClick={confirmPay}
                  disabled={loading || !slipFile || pmt.banks.length === 0}
                  className="w-full"
                >
                  {loading ? <><Loader2 className="h-5 w-5 animate-spin" /> กำลังส่ง...</> : `ส่งสลิป • ฿${total.toLocaleString()}`}
                </Button>
              </>
            )}
          </div>
        )}

        {step === "done" && (
          <div className="card-luxe p-6 md:p-10 animate-scale-in">
            {pendingMessage ? (
              <>
                <div className="text-center mb-6">
                  <Clock className="h-16 w-16 mx-auto text-amber-400 mb-3" />
                  <h2 className="font-display text-3xl font-bold text-gradient-gold">ส่งคำสั่งซื้อแล้ว</h2>
                  <p className="text-muted-foreground mt-2">{pendingMessage}</p>
                </div>
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 mb-6 flex gap-3">
                  <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-xs text-muted-foreground">
                    หากแอดมินยังไม่อนุมัติภายใน 30 นาที สามารถติดต่อสอบถามได้ที่หน้าโปรไฟล์
                  </div>
                </div>
                <div className="flex gap-3">
                  <Link to="/" className="flex-1"><Button variant="luxe" className="w-full">กลับหน้าหลัก</Button></Link>
                  <Link to="/my-vouchers" className="flex-1"><Button variant="gold" className="w-full" onClick={clear}>บัตรของฉัน</Button></Link>
                </div>
              </>
            ) : (
              <>
                <div className="text-center mb-6">
                  <CheckCircle2 className="h-16 w-16 mx-auto text-success mb-3" />
                  <h2 className="font-display text-3xl font-bold text-gradient-gold">ชำระเงินสำเร็จ!</h2>
                  <p className="text-muted-foreground">นี่คือรหัสบัตรของคุณ — เก็บรักษาให้ดี</p>
                </div>

                {codes.some((c) => c.pin || c.serial) && (
                  <div className="flex justify-end mb-3">
                    <Button variant="luxe" size="sm" onClick={() => setShowCodes(!showCodes)}>
                      {showCodes ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      {showCodes ? "ซ่อนรหัส" : "แสดงรหัส"}
                    </Button>
                  </div>
                )}

                <div className="space-y-3">
                  {codes.map((c, i) => (
                    <div key={i} className="rounded-xl border border-gold bg-card/60 p-4">
                      <div className="font-bold text-primary mb-2">{c.name}</div>
                      {c.pin || c.serial ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {c.pin && (
                            <div className="rounded-lg bg-background/60 p-3">
                              <div className="text-xs text-muted-foreground">PIN</div>
                              <div className="flex items-center justify-between gap-2">
                                <code className="font-mono text-base text-foreground tracking-wider">
                                  {showCodes ? c.pin : "••••••••••••••"}
                                </code>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copy(c.pin!)}>
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                          {c.serial && (
                            <div className="rounded-lg bg-background/60 p-3">
                              <div className="text-xs text-muted-foreground">Serial</div>
                              <div className="flex items-center justify-between gap-2">
                                <code className="font-mono text-base text-foreground tracking-wider">
                                  {showCodes ? c.serial : "••••••••••••"}
                                </code>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copy(c.serial!)}>
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">ไม่มีรหัสที่ต้องส่งมอบ</div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex gap-3 mt-6">
                  <Link to="/" className="flex-1"><Button variant="luxe" className="w-full">กลับหน้าหลัก</Button></Link>
                  <Button variant="gold" className="flex-1" onClick={() => { clear(); nav("/vouchers"); }}>ซื้อเพิ่ม</Button>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </Layout>
  );
};

export default Checkout;
