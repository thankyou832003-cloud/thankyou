import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { Search, Plus, Minus, Loader2, Wallet } from "lucide-react";

type Member = {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
  balance: number;
};

export const MembersAdmin = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Member | null>(null);
  const [delta, setDelta] = useState<string>("");
  const [mode, setMode] = useState<"add" | "sub">("add");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("board-admin", {
      body: { action: "list_members_admin" },
    });
    if (error || (data as any)?.error) {
      const msg = (data as any)?.error || error?.message || "โหลดข้อมูลสมาชิกไม่สำเร็จ";
      toast.error(msg);
      setMembers([]);
      setLoading(false);
      return;
    }
    setMembers(((data as any)?.members ?? []) as Member[]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session?.user) load();
    });

    // Realtime: keep member balances in sync with wallet changes
    const channel = supabase
      .channel("admin:wallets")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallets" },
        (payload: any) => {
          const row = payload.new ?? payload.old;
          if (!row?.user_id) return;
          const next = Number(row.balance ?? 0);
          setMembers((ms) =>
            ms.map((m) => (m.id === row.user_id ? { ...m, balance: next } : m)),
          );
        },
      )
      .subscribe();

    // Safety net: refresh on tab focus
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);

    return () => {
      sub.subscription.unsubscribe();
      supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.email?.toLowerCase().includes(q) ||
        m.display_name?.toLowerCase().includes(q),
    );
  }, [members, search]);

  const openAdjust = (m: Member) => {
    setSelected(m);
    setDelta("");
    setMode("add");
    setNote("");
  };

  const submit = async () => {
    if (!selected) return;
    const amount = Number(delta);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("กรุณากรอกจำนวนเครดิตที่ถูกต้อง");
      return;
    }
    const signed = mode === "add" ? amount : -amount;
    const newBalance = selected.balance + signed;
    if (newBalance < 0) {
      toast.error("ยอดเครดิตคงเหลือไม่พอสำหรับการหัก");
      return;
    }

    setSaving(true);
    const { data, error } = await supabase.functions.invoke("board-admin", {
      body: { action: "adjust_member_credit", user_id: selected.id, amount: signed, note },
    });
    if (error || (data as any)?.error) {
      setSaving(false);
      toast.error("ปรับเครดิตไม่สำเร็จ: " + ((data as any)?.error || error?.message));
      return;
    }

    // Use authoritative balance returned from server (avoids stale local math)
    const serverBalance = Number((data as any)?.balance);
    const finalBalance = Number.isFinite(serverBalance) ? serverBalance : newBalance;

    toast.success(
      `${signed > 0 ? "เพิ่ม" : "หัก"} ${Math.abs(signed).toLocaleString()} เครดิต ${signed > 0 ? "ให้" : "จาก"} ${selected.display_name || selected.email}`,
    );
    setMembers((ms) =>
      ms.map((m) => (m.id === selected.id ? { ...m, balance: finalBalance } : m)),
    );
    setSelected(null);
    setSaving(false);
    // Background refresh to ensure full sync
    load();
  };

  const initials = (m: Member) =>
    (m.display_name || m.email || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="card-luxe p-5">
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <div>
          <h2 className="font-bold text-lg">จัดการสมาชิก</h2>
          <p className="text-xs text-muted-foreground">
            ปรับยอดเครดิต และดูข้อมูลสมาชิกทั้งหมด
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่อหรืออีเมล..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mr-2" /> กำลังโหลด...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gold/30">
          <table className="w-full text-sm">
            <thead className="bg-card/60 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3 text-left w-12">#</th>
                <th className="px-3 py-3 text-left">สมาชิก</th>
                <th className="px-3 py-3 text-left hidden md:table-cell">อีเมล</th>
                <th className="px-3 py-3 text-right">เครดิตคงเหลือ</th>
                <th className="px-3 py-3 text-left hidden lg:table-cell">วันที่สมัคร</th>
                <th className="px-3 py-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-muted-foreground">
                    ไม่พบสมาชิก
                  </td>
                </tr>
              )}
              {filtered.map((m, idx) => (
                <tr
                  key={m.id}
                  className="border-t border-gold/15 hover:bg-primary/5 transition-smooth"
                >
                  <td className="px-3 py-3 text-muted-foreground">{idx + 1}</td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 border border-gold/40">
                        <AvatarImage src={m.avatar_url ?? undefined} />
                        <AvatarFallback className="bg-gradient-gold text-primary-foreground text-xs font-bold">
                          {initials(m)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="font-semibold">
                          {m.display_name || "ไม่มีชื่อ"}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {m.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 hidden md:table-cell text-muted-foreground">
                    {m.email}
                  </td>
                  <td className="px-3 py-3 text-right font-bold text-gradient-gold whitespace-nowrap">
                    {m.balance.toLocaleString()}
                  </td>
                  <td className="px-3 py-3 hidden lg:table-cell text-muted-foreground whitespace-nowrap">
                    {new Date(m.created_at).toLocaleDateString("th-TH", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                  <td className="px-3 py-3 text-right">
                    <Button
                      size="sm"
                      variant="gold"
                      onClick={() => openAdjust(m)}
                    >
                      <Wallet className="h-3.5 w-3.5" /> ปรับเครดิต
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>ปรับเครดิตสมาชิก</DialogTitle>
            <DialogDescription>
              {selected?.display_name || selected?.email} • ยอดปัจจุบัน{" "}
              <span className="font-bold text-gradient-gold">
                {selected?.balance.toLocaleString()}
              </span>{" "}
              เครดิต
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={mode === "add" ? "gold" : "outline"}
                onClick={() => setMode("add")}
              >
                <Plus className="h-4 w-4" /> เพิ่ม
              </Button>
              <Button
                variant={mode === "sub" ? "gold" : "outline"}
                onClick={() => setMode("sub")}
              >
                <Minus className="h-4 w-4" /> หัก
              </Button>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">
                จำนวนเครดิต
              </label>
              <Input
                type="number"
                min={1}
                placeholder="0"
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">
                หมายเหตุ (ถ้ามี)
              </label>
              <Input
                placeholder="เช่น โบนัสกิจกรรม"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {delta && Number(delta) > 0 && selected && (
              <div className="text-xs text-muted-foreground rounded-lg border border-gold/30 bg-card/40 p-3">
                ยอดหลังปรับ:{" "}
                <span className="font-bold text-gradient-gold">
                  {(
                    selected.balance +
                    (mode === "add" ? Number(delta) : -Number(delta))
                  ).toLocaleString()}
                </span>{" "}
                เครดิต
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelected(null)}>
              ยกเลิก
            </Button>
            <Button variant="gold" onClick={submit} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              ยืนยัน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
