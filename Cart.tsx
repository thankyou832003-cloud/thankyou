import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const AuthCallback = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const run = async () => {
      try {
        // Handle PKCE / code exchange (?code=...)
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(window.location.href);
          if (error) throw error;
        }

        // Wait briefly for implicit flow (#access_token=...) to be picked up by detectSessionInUrl
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          // Give the SDK a moment to parse hash tokens
          await new Promise((r) => setTimeout(r, 300));
        }

        navigate("/", { replace: true });
      } catch (e) {
        toast.error("เข้าสู่ระบบไม่สำเร็จ", {
          description: e instanceof Error ? e.message : "ลองใหม่อีกครั้ง",
        });
        navigate("/login", { replace: true });
      }
    };
    run();
  }, [navigate]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">กำลังเข้าสู่ระบบ...</p>
    </div>
  );
};

export default AuthCallback;
