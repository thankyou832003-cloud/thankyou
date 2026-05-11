import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Crown, Mail, Shield, Loader2, Phone, MessageSquare } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

type Mode = "social" | "email" | "phone";

const Login = () => {
  const [accepted, setAccepted] = useState(false);
  const [mode, setMode] = useState<Mode>("social");
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  const guard = () => {
    if (!accepted) {
      toast.error("กรุณายอมรับข้อตกลงและนโยบายความเป็นส่วนตัวก่อน");
      return false;
    }
    return true;
  };

  const oauthGoogle = async () => {
    if (!guard()) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + "/auth/callback" },
      });
      if (error) throw error;
    } catch (e) {
      toast.error("เข้าสู่ระบบไม่สำเร็จ", { description: e instanceof Error ? e.message : "ลองใหม่" });
      setBusy(false);
    }
  };

  const emailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard()) return;
    if (!email || !password) return toast.error("กรอกอีเมลและรหัสผ่าน");
    setBusy(true);
    try {
      if (isSignup) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("สมัครสมาชิกสำเร็จ!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("ยินดีต้อนรับกลับ!");
      }
      navigate("/", { replace: true });
    } catch (err) {
      toast.error("ไม่สำเร็จ", { description: err instanceof Error ? err.message : "ลองใหม่" });
    } finally {
      setBusy(false);
    }
  };

  const normalizePhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("66")) return "+" + digits;
    if (digits.startsWith("0")) return "+66" + digits.slice(1);
    return "+" + digits;
  };

  const sendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guard()) return;
    if (!phone) return toast.error("กรอกเบอร์โทรศัพท์");
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: normalizePhone(phone) });
      if (error) throw error;
      setOtpSent(true);
      toast.success("ส่งรหัส OTP แล้ว", { description: "ตรวจสอบ SMS ในมือถือ" });
    } catch (err) {
      toast.error("ส่ง OTP ไม่สำเร็จ", { description: err instanceof Error ? err.message : "ลองใหม่" });
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) return toast.error("กรอกรหัส OTP");
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: normalizePhone(phone),
        token: otp,
        type: "sms",
      });
      if (error) throw error;
      toast.success("เข้าสู่ระบบสำเร็จ!");
      navigate("/", { replace: true });
    } catch (err) {
      toast.error("รหัสไม่ถูกต้อง", { description: err instanceof Error ? err.message : "ลองใหม่" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <section className="container py-16 max-w-md">
        <div className="text-center mb-8">
          <Crown className="h-12 w-12 mx-auto text-primary glow-gold-sm rounded-full mb-3" />
          <h1 className="font-display text-3xl font-bold text-gradient-gold">ยินดีต้อนรับ</h1>
          <p className="text-muted-foreground text-sm mt-2">
            {mode === "social" && "เลือกวิธีเข้าสู่ระบบ"}
            {mode === "email" && (isSignup ? "สมัครสมาชิกใหม่" : "เข้าสู่ระบบด้วยอีเมล")}
            {mode === "phone" && "เข้าสู่ระบบด้วยเบอร์โทร (OTP)"}
          </p>
        </div>

        <div className="card-luxe p-6 md:p-8 space-y-3">
          {mode === "social" && (
            <>
              <button
                disabled={busy}
                onClick={oauthGoogle}
                className="w-full flex items-center gap-3 rounded-xl border-2 border-gold/40 bg-card/60 p-4 transition-smooth hover:border-primary hover:glow-gold-sm disabled:opacity-50"
              >
                <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center font-bold text-[#4285F4]">G</div>
                <div className="text-left flex-1">
                  <div className="font-bold">เข้าสู่ระบบด้วย Google</div>
                  <div className="text-xs text-muted-foreground">เชื่อมต่อ Gmail</div>
                </div>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              </button>

              <button
                onClick={() => { setMode("phone"); setOtpSent(false); }}
                className="w-full flex items-center gap-3 rounded-xl border-2 border-gold/40 bg-card/60 p-4 transition-smooth hover:border-primary hover:glow-gold-sm"
              >
                <div className="h-10 w-10 rounded-lg bg-gradient-gold flex items-center justify-center">
                  <Phone className="h-5 w-5 text-primary-foreground" />
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold">เข้าสู่ระบบด้วยเบอร์โทร</div>
                  <div className="text-xs text-muted-foreground">รับรหัส OTP ทาง SMS</div>
                </div>
              </button>

              <button
                onClick={() => setMode("email")}
                className="w-full flex items-center gap-3 rounded-xl border-2 border-gold/40 bg-card/60 p-4 transition-smooth hover:border-primary hover:glow-gold-sm"
              >
                <div className="h-10 w-10 rounded-lg bg-gradient-gold flex items-center justify-center">
                  <Mail className="h-5 w-5 text-primary-foreground" />
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold">เข้าสู่ระบบด้วยอีเมล</div>
                  <div className="text-xs text-muted-foreground">ใช้อีเมล + รหัสผ่าน</div>
                </div>
              </button>
            </>
          )}

          {mode === "email" && (
            <form onSubmit={emailAuth} className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">อีเมล</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">รหัสผ่าน</label>
                <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
              </div>
              <Button type="submit" variant="gold" className="w-full" disabled={busy}>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSignup ? "สมัครสมาชิก" : "เข้าสู่ระบบ"}
              </Button>
              <div className="flex items-center justify-between text-xs">
                <button type="button" onClick={() => setIsSignup(!isSignup)} className="text-primary underline">
                  {isSignup ? "มีบัญชีแล้ว? เข้าสู่ระบบ" : "ยังไม่มีบัญชี? สมัครเลย"}
                </button>
                <button type="button" onClick={() => setMode("social")} className="text-muted-foreground underline">
                  ← กลับ
                </button>
              </div>
            </form>
          )}

          {mode === "phone" && (
            <div className="space-y-3">
              {!otpSent ? (
                <form onSubmit={sendOtp} className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground">เบอร์โทรศัพท์ (เช่น 0812345678)</label>
                    <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08X-XXX-XXXX" />
                  </div>
                  <Button type="submit" variant="gold" className="w-full" disabled={busy}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <MessageSquare className="h-4 w-4" /> ส่งรหัส OTP
                  </Button>
                </form>
              ) : (
                <form onSubmit={verifyOtp} className="space-y-3">
                  <div className="text-xs text-muted-foreground text-center">
                    ส่ง OTP ไปยัง <span className="text-primary font-bold">{normalizePhone(phone)}</span>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">รหัส OTP 6 หลัก</label>
                    <Input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                      placeholder="••••••"
                      className="text-center text-2xl tracking-widest font-bold"
                    />
                  </div>
                  <Button type="submit" variant="gold" className="w-full" disabled={busy || otp.length < 6}>
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    ยืนยัน OTP
                  </Button>
                  <button
                    type="button"
                    onClick={() => { setOtpSent(false); setOtp(""); }}
                    className="text-xs text-muted-foreground underline w-full text-center"
                  >
                    เปลี่ยนเบอร์โทร
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => { setMode("social"); setOtpSent(false); setOtp(""); }}
                className="text-muted-foreground underline text-xs"
              >
                ← กลับ
              </button>
            </div>
          )}

          <label className="flex items-start gap-2 pt-4 text-sm cursor-pointer">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 accent-primary" />
            <span className="text-muted-foreground">
              ฉันยอมรับ <Link to="/privacy" className="text-primary underline">นโยบายความเป็นส่วนตัว</Link> และเงื่อนไขการใช้งานตาม PDPA
            </span>
          </label>
        </div>

        <div className="text-center text-xs text-muted-foreground mt-6 flex items-center justify-center gap-1">
          <Shield className="h-3 w-3" /> เข้ารหัสข้อมูลตามมาตรฐาน PDPA
        </div>
      </section>
    </Layout>
  );
};
export default Login;
