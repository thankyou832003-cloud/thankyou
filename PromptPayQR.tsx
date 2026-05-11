import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Copy, QrCode, Landmark, CheckCircle2 } from "lucide-react";

type Bank = {
  id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
};

type PM = {
  qr_image_url: string;
  qr_label: string;
  banks: Bank[];
};

export const PaymentInfoCard = () => {
  const [pm, setPm] = useState<PM | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
          qr_image_url: v.qr_image_url ?? "",
          qr_label: v.qr_label ?? "PromptPay / สแกนจ่าย",
          banks: Array.isArray(v.banks) ? v.banks : [],
        });
      }
      setLoading(false);
    })();
  }, []);

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success("คัดลอกแล้ว");
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };

  if (loading) {
    return (
      <div className="card-luxe p-6 text-center text-muted-foreground text-sm">
        <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
        กำลังโหลดช่องทางชำระเงิน...
      </div>
    );
  }

  if (!pm || (!pm.qr_image_url && pm.banks.length === 0)) {
    return (
      <div className="card-luxe p-6 text-center text-sm text-muted-foreground">
        ยังไม่มีช่องทางการชำระเงิน — กรุณาติดต่อแอดมิน
      </div>
    );
  }

  return (
    <div className="card-luxe p-6 space-y-5">
      <div className="text-center">
        <Badge className="bg-primary/15 text-primary border-gold mb-1">ช่องทางชำระเงิน</Badge>
        <h3 className="font-display text-xl font-bold text-gradient-gold">โอนเงินเพื่อเติมเครดิต</h3>
      </div>

      {/* QR */}
      {pm.qr_image_url && (
        <Card className="p-4 border-gold/40 bg-card/40">
          <div className="flex items-center gap-2 mb-3 justify-center">
            <QrCode className="h-4 w-4 text-primary" />
            <span className="font-bold text-sm">{pm.qr_label}</span>
          </div>
          <div className="mx-auto max-w-[240px] aspect-square rounded-lg overflow-hidden bg-white p-2 border border-gold/40">
            <img src={pm.qr_image_url} alt="QR Code" className="w-full h-full object-contain" />
          </div>
        </Card>
      )}

      {/* Banks */}
      {pm.banks.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Landmark className="h-4 w-4 text-primary" />
            หรือโอนผ่านบัญชีธนาคาร
          </div>
          {pm.banks.map((b) => (
            <Card key={b.id} className="p-3 border-gold/30 bg-card/40">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <div className="text-xs text-muted-foreground">{b.bank_name}</div>
                  <div className="font-bold text-foreground">{b.account_name}</div>
                  <div className="font-mono text-lg text-gradient-gold tracking-wider mt-0.5">
                    {b.account_number}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copy(b.account_number, b.id)}
                  className="border-gold/50"
                >
                  {copiedKey === b.id ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5 text-success" /> คัดลอกแล้ว
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> คัดลอกเลขบัญชี
                    </>
                  )}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <p className="text-xs text-center text-muted-foreground">
        หลังโอนเงิน กรุณาอัปโหลดสลิป ระบบจะตรวจสอบและเติมเครดิตให้อัตโนมัติ
      </p>
    </div>
  );
};
