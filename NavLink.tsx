import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Plus, Trash2, Star, Landmark, Save } from "lucide-react";

type Bank = {
  id: string;
  user_id: string;
  bank_name: string;
  account_name: string;
  account_number: string;
  is_default: boolean;
};

type MyBankAccountsProps = {
  onChanged?: () => void;
};

const THAI_BANKS = [
  "กสิกรไทย", "ไทยพาณิชย์", "กรุงเทพ", "กรุงไทย", "กรุงศรีอยุธยา",
  "ทหารไทยธนชาต (TTB)", "ออมสิน", "ธ.ก.ส.", "อาคารสงเคราะห์", "เกียรตินาคิน",
  "ซีไอเอ็มบี ไทย", "ยูโอบี", "แลนด์ แอนด์ เฮ้าส์", "ไทยเครดิต", "อิสลามแห่งประเทศไทย",
];

const bankAction = async <T,>(action: string, payload: Record<string, unknown> = {}) => {
  const { data, error } = await supabase.functions.invoke<T>("board-admin", {
    body: { action, ...payload },
  });
  if (error) throw error;
  const maybeError = (data as any)?.error;
  if (maybeError) throw new Error(maybeError);
  return data as T;
};

export const MyBankAccounts = ({ onChanged }: MyBankAccountsProps) => {
  const [list, setList] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Bank> | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await bankAction<{ accounts: Bank[] }>("list_my_bank_accounts");
      setList(data.accounts ?? []);
    } catch (error: any) {
      toast.error("โหลดบัญชีไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!editing) return;
    if (!editing.bank_name?.trim()) return toast.error("กรุณาเลือกธนาคาร");
    if (!editing.account_name?.trim()) return toast.error("กรุณากรอกชื่อบัญชี");
    const digits = (editing.account_number ?? "").replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15)
      return toast.error("เลขบัญชีต้อง 10–15 หลัก");

    setSaving(true);
    try {
      await bankAction("save_my_bank_account", {
        account: {
          id: editing.id,
          bank_name: editing.bank_name.trim(),
          account_name: editing.account_name.trim(),
          account_number: digits,
          is_default: editing.is_default ?? list.length === 0,
        },
      });
      toast.success(editing.id ? "อัปเดตบัญชีแล้ว" : "เพิ่มบัญชีแล้ว");
      setEditing(null);
      load();
      onChanged?.();
    } catch (error: any) {
      toast.error("บันทึกไม่สำเร็จ: " + (error?.message ?? "unknown"));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (b: Bank) => {
    if (!confirm(`ลบบัญชี ${b.bank_name} - ${b.account_number} ?`)) return;
    try {
      await bankAction("delete_my_bank_account", { account_id: b.id });
      toast.success("ลบบัญชีแล้ว");
      load();
      onChanged?.();
    } catch (error: any) {
      toast.error("ลบไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
  };

  const setDefault = async (b: Bank) => {
    try {
      await bankAction("set_default_bank_account", { account_id: b.id });
      toast.success("ตั้งเป็นบัญชีหลักแล้ว");
      load();
      onChanged?.();
    } catch (error: any) {
      toast.error("ตั้งบัญชีหลักไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
  };

  return (
    <div className="card-luxe p-5">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Landmark className="h-5 w-5 text-primary" /> บัญชีธนาคารของคุณ
          </h3>
          <p className="text-xs text-muted-foreground">
            สำหรับให้แอดมินโอนเงินคืนเข้าบัญชีของคุณ
          </p>
        </div>
        <Button
          variant="gold"
          size="sm"
          onClick={() =>
            setEditing({
              bank_name: "",
              account_name: "",
              account_number: "",
              is_default: list.length === 0,
            })
          }
        >
          <Plus className="h-4 w-4" /> เพิ่มบัญชี
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-6 text-muted-foreground text-sm">
          <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
          กำลังโหลด...
        </div>
      ) : list.length === 0 && !editing ? (
        <div className="text-center py-6 text-sm text-muted-foreground">
          ยังไม่มีบัญชี — กดปุ่ม "เพิ่มบัญชี" เพื่อบันทึกข้อมูลรับเงินคืน
        </div>
      ) : (
        <div className="space-y-2">
          {list.map((b) => (
            <Card
              key={b.id}
              className={`p-3 border bg-card/40 ${
                b.is_default ? "border-primary glow-gold-sm" : "border-gold/30"
              }`}
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex-1 min-w-[200px]">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{b.bank_name}</span>
                    {b.is_default && (
                      <Badge className="bg-gradient-gold text-primary-foreground text-[10px] h-4">
                        บัญชีหลัก
                      </Badge>
                    )}
                  </div>
                  <div className="font-bold">{b.account_name}</div>
                  <div className="font-mono text-base tracking-wider text-gradient-gold mt-0.5">
                    {b.account_number}
                  </div>
                </div>
                <div className="flex gap-1">
                  {!b.is_default && (
                    <Button size="sm" variant="outline" onClick={() => setDefault(b)}>
                      <Star className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setEditing(b)}>
                    แก้ไข
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-destructive text-destructive"
                    onClick={() => remove(b)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Inline form */}
      {editing && (
        <Card className="mt-4 p-4 border-primary/40 bg-card/60">
          <div className="font-bold mb-3">{editing.id ? "แก้ไขบัญชี" : "เพิ่มบัญชีใหม่"}</div>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-muted-foreground">ธนาคาร</label>
              <select
                value={editing.bank_name ?? ""}
                onChange={(e) => setEditing({ ...editing, bank_name: e.target.value })}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">-- เลือกธนาคาร --</option>
                {THAI_BANKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground">ชื่อบัญชี</label>
              <Input
                value={editing.account_name ?? ""}
                onChange={(e) => setEditing({ ...editing, account_name: e.target.value })}
                placeholder="เช่น นาย สมชาย ใจดี"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">เลขบัญชี</label>
              <Input
                value={editing.account_number ?? ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    account_number: e.target.value.replace(/\D/g, "").slice(0, 15),
                  })
                }
                placeholder="ตัวเลข 10–15 หลัก"
                inputMode="numeric"
                maxLength={15}
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                เฉพาะตัวเลข • {(editing.account_number ?? "").replace(/\D/g, "").length}/15 หลัก
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editing.is_default ?? false}
                onChange={(e) => setEditing({ ...editing, is_default: e.target.checked })}
              />
              ตั้งเป็นบัญชีหลัก
            </label>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setEditing(null)} disabled={saving}>
                ยกเลิก
              </Button>
              <Button variant="gold" onClick={save} disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                บันทึก
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};
