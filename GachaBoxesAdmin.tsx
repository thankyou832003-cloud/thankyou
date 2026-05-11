import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Upload, Loader2, Copy, Landmark, CheckCircle2 } from "lucide-react";
import { PromptPayQR } from "./PromptPayQR";

type Bank = { id: string; bank_name: string; account_name: string; account_number: string };
type PM = { promptpay_id: string; qr_image_url: string; qr_label: string; banks: Bank[] };

const presets = [100, 300, 500, 1000, 2000, 5000];

export const TopupQR = () => {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pm, setPm] = useState<PM>({ promptpay_id: "", qr_image_url: "", qr_label: "PromptPay / สแกนจ่าย", banks: [] });
  const [pmLoading, setPmLoading] = useState(true);
  const [selectedBankIdx, setSelectedBankIdx] = useState(0);

  const [amount, setAmount] = useState<number>(300);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [slipPreview, setSlipPreview] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("settings")
        .select("value")
        .eq("key", "payment_methods")
        .maybeSingle();
      if (data?.value) {
        const v = data.value as any;
        setPm({
          promptpay_id: v.promptpay_id ?? "",
          qr_image_url: v.qr_image_url ?? "",
          qr_label: v.qr_label ?? "PromptPay / สแกนจ่าย",
          banks: Array.isArray(v.banks) ? v.banks : [],
        });
      }
      setPmLoading(false);
    })();
  }, []);

  const onPickSlip = (f: File | null) => {
    setSlipFile(f);
    setSlipPreview(f ? URL.createObjectURL(f) : "");
  };

  const handleAmount = (v: string) => {
    const digits = v.replace(/\D/g, "").slice(0, 7);
    setAmount(parseInt(digits || "0", 10));
  };

  const copy = (t: string) => {
    navigator.clipboard.writeText(t);
    toast.success("คัดลอกแล้ว");
  };

  const submit = async () => {
    if (!user) return toast.error("กรุณาเข้าสู่ระบบ");
    if (amount < 20) return toast.error("เติมขั้นต่ำ 20 บาท");
    if (!slipFile) return toast.error("กรุณาแนบสลิปการโอน");

    setSubmitting(true);
    try {
      const ext = slipFile.name.split(".").pop() || "jpg";
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("slips")
        .upload(path, slipFile, { cacheControl: "3600", upsert: false });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("slips").getPublicUrl(path);

      const { error } = await supabase.from("topup_slips").insert({
        user_id: user.id,
        image_url: pub.publicUrl,
        amount,
      });
      if (error) throw error;

      toast.success("ส่งสลิปเรียบร้อย", {
        description: "ระบบจะตรวจสอบและเติมเครดิตให้อัตโนมัติ",
      });
      setDone(true);
      setSlipFile(null);
      setSlipPreview("");
    } catch (e: any) {
      toast.error("ส่งสลิปไม่สำเร็จ: " + (e?.message ?? "unknown"));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="card-luxe p-8 text-center space-y-3 animate-scale-in">
        <CheckCircle2 className="h-16 w-16 mx-auto text-success" />
        <h3 className="font-display text-2xl font-bold text-gradient-gold">ส่งสลิปแล้ว</h3>
        <p className="text-sm text-muted-foreground">
          ระบบกำลังตรวจสอบสลิป — เครดิตจะเข้ากระเป๋าภายในไม่กี่นาที
        </p>
        <Button variant="luxe" onClick={() => setDone(false)}>เติมเงินอีกครั้ง</Button>
      </div>
    );
  }

  const promptpayDigits = pm.promptpay_id.replace(/\D/g, "");
  const selectedBank = pm.banks[selectedBankIdx];

  return (
    <div className="card-luxe p-6 space-y-5">
      <div className="text-center">
        <Badge className="bg-primary/15 text-primary border-gold mb-1">เติมเงินอัตโนมัติ</Badge>
        <h3 className="font-display text-xl font-bold text-gradient-gold">สแกน QR เพื่อเติมเครดิต</h3>
        <p className="text-xs text-muted-foreground mt-1">กรอกจำนวนเงิน → สแกน QR → แนบสลิป</p>
      </div>

      {/* Amount */}
      <div>
        <label className="text-sm font-semibold mb-2 block">จำนวนเงิน (บาท)</label>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {presets.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setAmount(p)}
              className={`rounded-lg border-2 py-2 font-bold text-sm transition-smooth ${
                amount === p
                  ? "border-primary bg-gradient-gold-soft text-primary glow-gold-sm"
                  : "border-gold/40 hover:border-primary"
              }`}
            >
              ฿{p.toLocaleString()}
            </button>
          ))}
        </div>
        <Input
          type="text"
          inputMode="numeric"
          value={amount === 0 ? "" : amount.toString()}
          onChange={(e) => handleAmount(e.target.value)}
          maxLength={7}
          placeholder="ระบุจำนวนเอง"
          className="text-lg font-bold text-center"
        />
      </div>

      {/* QR */}
      {amount >= 20 && (
        <div className="rounded-xl border border-gold/30 bg-background/30 p-4">
          {promptpayDigits ? (
            <PromptPayQR
              target={promptpayDigits}
              amount={amount}
              size={220}
              label={pm.qr_label || "PromptPay / สแกนจ่าย"}
            />
          ) : pm.qr_image_url ? (
            <div className="text-center">
              <div className="font-bold text-sm mb-2">{pm.qr_label}</div>
              <div className="mx-auto max-w-[240px] aspect-square rounded-lg overflow-hidden bg-white p-2 border border-gold/40">
                <img src={pm.qr_image_url} alt="QR" className="w-full h-full object-contain" />
              </div>
            </div>
          ) : (
            <div className="text-center text-sm text-muted-foreground py-6">
              {pmLoading ? "กำลังโหลด QR..." : "แอดมินยังไม่ได้ตั้งค่า QR — กรุณาโอนผ่านบัญชีธนาคาร"}
            </div>
          )}
        </div>
      )}

      {/* Bank info */}
      {pm.banks.length > 0 && (
        <div className="rounded-xl border border-gold/30 bg-card/40 p-3">
          <div className="flex items-center gap-2 mb-2 text-sm font-bold">
            <Landmark className="h-4 w-4 text-primary" /> หรือโอนผ่านบัญชีธนาคาร
          </div>
          {pm.banks.length > 1 && (
            <div className="grid grid-cols-2 gap-2 mb-2">
              {pm.banks.map((b, idx) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBankIdx(idx)}
                  className={`text-left rounded-lg p-2 border-2 text-xs transition-smooth ${
                    selectedBankIdx === idx ? "border-primary bg-gradient-gold-soft" : "border-gold/30"
                  }`}
                >
                  <div className="text-muted-foreground">{b.bank_name}</div>
                  <div className="font-mono">{b.account_number}</div>
                </button>
              ))}
            </div>
          )}
          {selectedBank && (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex-1 min-w-[180px]">
                <div className="text-xs text-muted-foreground">{selectedBank.bank_name}</div>
                <div className="font-bold">{selectedBank.account_name}</div>
                <div className="font-mono text-base text-gradient-gold">{selectedBank.account_number}</div>
              </div>
              <Button size="sm" variant="outline" onClick={() => copy(selectedBank.account_number.replace(/\D/g, ""))}>
                <Copy className="h-3.5 w-3.5" /> คัดลอก
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Slip upload */}
      <div>
        <label className="text-sm font-semibold mb-2 block">แนบสลิปหลังโอน *</label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => onPickSlip(e.target.files?.[0] ?? null)}
        />
        {slipPreview ? (
          <div className="space-y-2">
            <img src={slipPreview} alt="สลิป" className="rounded-xl max-h-60 mx-auto border border-gold/30" />
            <Button variant="outline" size="sm" onClick={() => onPickSlip(null)} className="w-full">
              เปลี่ยนรูปสลิป
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-xl border-2 border-dashed border-gold/40 p-6 text-center hover:border-primary transition-smooth"
          >
            <Upload className="h-8 w-8 mx-auto text-primary mb-2" />
            <div className="text-sm font-semibold">แตะเพื่อแนบรูปสลิป</div>
            <div className="text-xs text-muted-foreground mt-1">JPG / PNG</div>
          </button>
        )}
      </div>

      <Button
        variant="gold"
        size="xl"
        className="w-full"
        onClick={submit}
        disabled={submitting || !slipFile || amount < 20}
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        ส่งสลิป • ฿{amount.toLocaleString()}
      </Button>

      <p className="text-[11px] text-center text-muted-foreground">
        ใช้ยอดเต็มบาทไม่มีเศษสตางค์ • ระบบตรวจสลิปอัตโนมัติ ภายใน 1–5 นาที
      </p>
    </div>
  );
};
