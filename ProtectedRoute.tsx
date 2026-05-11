import { useEffect, useState } from "react";
import generatePayload from "promptpay-qr";
import QRCode from "qrcode";
import { Loader2, QrCode as QrIcon } from "lucide-react";

type Props = {
  /** เลขบัญชีพร้อมเพย์ — เบอร์โทร 10 หลัก, เลขบัตร 13 หลัก, หรือเลขบัญชีธนาคาร */
  target: string;
  /** ยอดเงิน (บาท) — ถ้าไม่ระบุจะเป็น Static QR */
  amount?: number;
  size?: number;
  label?: string;
};

/**
 * แสดง PromptPay QR Code (Dynamic ตามยอดเงิน หรือ Static)
 * ใช้มาตรฐาน EMVCo ของธนาคารแห่งประเทศไทย
 */
export const PromptPayQR = ({ target, amount, size = 240, label }: Props) => {
  const [dataUrl, setDataUrl] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");

    try {
      const cleanTarget = target.replace(/[-\s]/g, "");
      const opts = amount && amount > 0 ? { amount: Number(amount.toFixed(2)) } : {};
      const payload = generatePayload(cleanTarget, opts);

      QRCode.toDataURL(payload, {
        width: size,
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#000000", light: "#ffffff" },
      })
        .then((url) => {
          if (!cancelled) {
            setDataUrl(url);
            setLoading(false);
          }
        })
        .catch((e) => {
          if (!cancelled) {
            setError(e?.message ?? "สร้าง QR ไม่สำเร็จ");
            setLoading(false);
          }
        });
    } catch (e: any) {
      setError(e?.message ?? "เลขบัญชีไม่ถูกต้อง");
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [target, amount, size]);

  if (loading) {
    return (
      <div
        className="mx-auto flex items-center justify-center bg-white rounded-lg"
        style={{ width: size, height: size }}
      >
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !dataUrl) {
    return (
      <div
        className="mx-auto flex flex-col items-center justify-center bg-white rounded-lg text-center p-3"
        style={{ width: size, height: size }}
      >
        <QrIcon className="h-8 w-8 text-destructive mb-1" />
        <span className="text-xs text-destructive">{error || "ไม่สามารถสร้าง QR"}</span>
      </div>
    );
  }

  return (
    <div className="text-center">
      <img
        src={dataUrl}
        alt={label || "PromptPay QR"}
        className="mx-auto rounded-lg bg-white p-2 border border-gold/40"
        style={{ width: size, height: size }}
      />
      {amount && amount > 0 && (
        <div className="mt-2 font-display text-lg font-bold text-gradient-gold">
          ฿{amount.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </div>
      )}
      {label && <div className="text-xs text-muted-foreground mt-1">{label}</div>}
    </div>
  );
};
