import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Upload, Save, QrCode, Landmark, Trash2, Plus } from "lucide-react";

type BankAcct = {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
};

type PaymentSettings = {
  promptpay_id: string;
  qr_image_url: string;
  qr_label: string;
  banks: BankAcct[];
};

const empty: PaymentSettings = { promptpay_id: "", qr_image_url: "", qr_label: "PromptPay / สแกนจ่าย", banks: [] };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientDbError = (error: any) => {
  const text = `${error?.code ?? ""} ${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();
  return (
    error?.status === 500 ||
    error?.status === 503 ||
    ["pgrst000", "pgrst001", "pgrst002"].includes(String(error?.code ?? "").toLowerCase()) ||
    text.includes("schema cache") ||
    text.includes("08p01") ||
    text.includes("database error") ||
    text.includes("not accepting connections")
  );
};

const withDbRetry = async <T,>(operation: () => PromiseLike<{ data: T; error: any }>, attempts = 6) => {
  let lastError: any = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const result = await operation();
    if (!result.error) return result;
    lastError = result.error;
    if (!isTransientDbError(result.error) || attempt === attempts - 1) break;
    await sleep(Math.min(1000 * (attempt + 1), 4000));
  }
  return { data: null as T, error: lastError };
};

const adminAction = async <T,>(action: string, payload: Record<string, unknown> = {}) => {
  const { data, error } = await supabase.functions.invoke<T>("board-admin", {
    body: { action, ...payload },
  });
  if (error) throw error;
  const maybeError = (data as any)?.error;
  if (maybeError) throw new Error(maybeError);
  return data as T;
};

export const PaymentMethodsAdmin = () => {
  const [data, setData] = useState<PaymentSettings>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const row = await adminAction<{ value: any }>("get_payment_methods");
      if (row?.value) {
        const v = row.value as any;
        setData({
          promptpay_id: v.promptpay_id ?? "",
          qr_image_url: v.qr_image_url ?? "",
          qr_label: v.qr_label ?? "PromptPay / สแกนจ่าย",
          banks: Array.isArray(v.banks) ? v.banks : [],
        });
      }
    } catch (error: any) {
      toast.error("โหลดช่องทางชำระเงินไม่สำเร็จ: " + (error?.message ?? "unknown"));
      setLoading(false);
      return;
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleQrUpload = async (file: File) => {
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `qr-${crypto.randomUUID()}.${ext}`;
    const { error } = await withDbRetry(() =>
      supabase.storage.from("payment-qr").upload(path, file, { upsert: false }),
    );
    if (error) {
      setUploading(false);
      return toast.error(
        isTransientDbError(error)
          ? "อัปโหลดไม่สำเร็จ: ระบบฐานข้อมูลกำลังเชื่อมต่อใหม่ กรุณารอสักครู่แล้วลองอีกครั้ง"
          : "อัปโหลดไม่สำเร็จ: " + error.message,
      );
    }
    const { data: pub } = supabase.storage.from("payment-qr").getPublicUrl(path);
    setData((d) => ({ ...d, qr_image_url: pub.publicUrl }));
    setUploading(false);
    toast.success("อัปโหลด QR สำเร็จ");
  };

  const addBank = () =>
    setData((d) => ({
      ...d,
      banks: [
        ...d.banks,
        { id: crypto.randomUUID(), bank_name: "", account_name: "", account_number: "" },
      ],
    }));

  const updateBank = (id: string, patch: Partial<BankAcct>) =>
    setData((d) => ({
      ...d,
      banks: d.banks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));

  const removeBank = (id: string) =>
    setData((d) => ({ ...d, banks: d.banks.filter((b) => b.id !== id) }));

  const save = async () => {
    setSaving(true);
    const cleanBanks = data.banks
      .map((b) => ({ ...b, account_number: b.account_number.replace(/\D/g, "").slice(0, 15) }))
      .filter((b) => b.bank_name.trim() && b.account_name.trim() && b.account_number.trim());
    if (cleanBanks.some((b) => b.account_number.length < 10)) {
      setSaving(false);
      return toast.error("เลขบัญชีธนาคารต้อง 10–15 หลัก");
    }
    try {
      const result = await adminAction<{ value: PaymentSettings }>("save_payment_methods", {
        value: {
          promptpay_id: data.promptpay_id,
          qr_image_url: data.qr_image_url,
          qr_label: data.qr_label,
          banks: cleanBanks,
        },
      });
      toast.success("บันทึกช่องทางการชำระเงินแล้ว");
      setData(result.value ?? { ...data, banks: cleanBanks });
    } catch (error: any) {
      toast.error("บันทึกไม่สำเร็จ: " + (error?.message ?? "unknown"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="card-luxe p-10 text-center text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> กำลังโหลด...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card-luxe p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="font-bold text-lg">ช่องทางการชำระเงิน</h2>
            <p className="text-xs text-muted-foreground">
              QR Code และเลขบัญชีที่ลูกค้าใช้โอนเข้ามาเติมเครดิต
            </p>
          </div>
          <Button variant="gold" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            บันทึก
          </Button>
        </div>

        {/* QR Section */}
        <Card className="p-4 mb-4 border-gold/30 bg-card/40">
          <div className="flex items-center gap-2 mb-3">
            <QrCode className="h-4 w-4 text-primary" />
            <h3 className="font-bold">QR Code สำหรับสแกนจ่าย</h3>
          </div>
          <div className="grid md:grid-cols-[200px_1fr] gap-4">
            <div className="aspect-square rounded-lg border-2 border-dashed border-gold/40 flex items-center justify-center bg-card/60 overflow-hidden">
              {data.qr_image_url ? (
                <img src={data.qr_image_url} alt="QR" className="w-full h-full object-contain" />
              ) : (
                <div className="text-center text-xs text-muted-foreground p-4">
                  <QrCode className="h-10 w-10 mx-auto mb-2 opacity-40" />
                  ยังไม่มี QR
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">PromptPay ID (เบอร์มือถือ / เลขบัตร / เลขบัญชี)</label>
                <Input
                  value={data.promptpay_id}
                  onChange={(e) => setData({ ...data, promptpay_id: e.target.value.replace(/\D/g, "").slice(0, 15) })}
                  placeholder="เช่น 0812345678 หรือ 5034639601"
                  inputMode="numeric"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  ใช้สร้าง QR ฝั่งลูกค้าตามยอดเงินอัตโนมัติ — เว้นว่างถ้าจะใช้รูป QR แทน
                </p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">ข้อความใต้ QR</label>
                <Input
                  value={data.qr_label}
                  onChange={(e) => setData({ ...data, qr_label: e.target.value })}
                  placeholder="PromptPay / สแกนจ่าย"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">URL รูปภาพ</label>
                <Input
                  value={data.qr_image_url}
                  onChange={(e) => setData({ ...data, qr_image_url: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <label className="cursor-pointer inline-block">
                <Button type="button" variant="outline" disabled={uploading} asChild>
                  <span>
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    อัปโหลดรูป QR
                  </span>
                </Button>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleQrUpload(f);
                  }}
                />
              </label>
            </div>
          </div>
        </Card>

        {/* Banks */}
        <Card className="p-4 border-gold/30 bg-card/40">
          <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-primary" />
              <h3 className="font-bold">บัญชีธนาคาร</h3>
              <Badge variant="outline" className="border-gold/40">
                {data.banks.length} บัญชี
              </Badge>
            </div>
            <Button size="sm" variant="outline" onClick={addBank}>
              <Plus className="h-3.5 w-3.5" /> เพิ่มบัญชี
            </Button>
          </div>

          {data.banks.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              ยังไม่มีบัญชี — กดปุ่ม "เพิ่มบัญชี"
            </div>
          ) : (
            <div className="space-y-3">
              {data.banks.map((b) => (
                <div
                  key={b.id}
                  className="grid md:grid-cols-[1fr_1.2fr_1.4fr_auto] gap-2 items-end p-3 rounded-lg border border-gold/20 bg-background/40"
                >
                  <div>
                    <label className="text-xs text-muted-foreground">ธนาคาร</label>
                    <Input
                      value={b.bank_name}
                      placeholder="กสิกรไทย"
                      onChange={(e) => updateBank(b.id, { bank_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">ชื่อบัญชี</label>
                    <Input
                      value={b.account_name}
                      placeholder="นาย ก. ข."
                      onChange={(e) => updateBank(b.id, { account_name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">เลขบัญชี</label>
                    <Input
                      value={b.account_number}
                      placeholder="ตัวเลข 10–15 หลัก"
                      inputMode="numeric"
                      maxLength={15}
                      onChange={(e) => updateBank(b.id, { account_number: e.target.value.replace(/\D/g, "").slice(0, 15) })}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-destructive text-destructive"
                    onClick={() => removeBank(b.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
