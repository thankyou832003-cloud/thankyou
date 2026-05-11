import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Upload,
  KeyRound,
  AlertTriangle,
  Package,
} from "lucide-react";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  type: string;
  image_url: string | null;
  active: boolean;
  stock: number;
  service_fee: number;
  available_codes?: number;
};

type CodeRow = {
  id: string;
  pin: string;
  serial: string | null;
  used: boolean;
  used_at: string | null;
  created_at: string;
};

const LOW_STOCK_THRESHOLD = 5;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isTransientDbError = (error: any) => {
  const text = `${error?.code ?? ""} ${error?.message ?? ""} ${error?.details ?? ""}`.toLowerCase();
  return (
    error?.status === 503 ||
    ["pgrst000", "pgrst001", "pgrst002"].includes(String(error?.code ?? "").toLowerCase()) ||
    text.includes("schema cache") ||
    text.includes("retrying") ||
    text.includes("no connection") ||
    text.includes("database connection") ||
    text.includes("not accepting connections")
  );
};

const withDbRetry = async <T,>(operation: () => PromiseLike<{ data: T; error: any }>, attempts = 8) => {
  let lastError: any = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const result = await operation();
    if (!result.error) return result;
    lastError = result.error;
    if (!isTransientDbError(result.error) || attempt === attempts - 1) break;
    await sleep(Math.min(1200 * (attempt + 1), 5000));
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

export const ProductsAdmin = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [codesFor, setCodesFor] = useState<Product | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const result = await adminAction<{ products: Product[] }>("list_products");
      setProducts(result.products ?? []);
      setLoading(false);
      return;
    } catch (error: any) {
      toast.error("โหลดสินค้าไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const startCreate = () =>
    setEditing({
      name: "",
      description: "",
      price: 0,
      type: "voucher",
      image_url: "",
      active: true,
      stock: 0,
      service_fee: 0,
    });

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage
      .from("product-images")
      .upload(path, file, { upsert: false });
    if (error) {
      setUploading(false);
      toast.error("อัปโหลดไม่สำเร็จ: " + error.message);
      return;
    }
    const { data } = supabase.storage.from("product-images").getPublicUrl(path);
    setEditing((e) => (e ? { ...e, image_url: data.publicUrl } : e));
    setUploading(false);
    toast.success("อัปโหลดรูปสำเร็จ");
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.name?.trim()) return toast.error("กรุณากรอกชื่อสินค้า");
    if (editing.price == null || Number(editing.price) < 0)
      return toast.error("ราคาไม่ถูกต้อง");

    setSaving(true);
    const payload = {
      name: editing.name.trim(),
      description: editing.description?.trim() ? editing.description.trim() : null,
      price: Number(editing.price),
      type: (editing.type ?? "voucher") as "voucher" | "topup",
      image_url: editing.image_url?.trim() ? editing.image_url.trim() : null,
      active: editing.active ?? true,
      stock: Number(editing.stock ?? 0),
      service_fee: Number(editing.service_fee ?? 0),
    };

    try {
      await adminAction("save_product", { product: { ...payload, id: editing.id } });
      setSaving(false);
      toast.success(editing.id ? "อัปเดตสินค้าแล้ว" : "เพิ่มสินค้าแล้ว");
      setEditing(null);
      load();
      return;
    } catch (error: any) {
      setSaving(false);
      console.error("Product save failed:", error);
      toast.error("บันทึกไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
  };

  const remove = async (p: Product) => {
    if (!confirm(`ลบสินค้า "${p.name}" ?`)) return;
    try {
      await adminAction("delete_product", { product_id: p.id });
    } catch (error: any) {
      return toast.error("ลบไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    toast.success("ลบแล้ว");
    load();
  };

  return (
    <div className="space-y-4">
      <div className="card-luxe p-5">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="font-bold text-lg">จัดการสินค้า</h2>
            <p className="text-xs text-muted-foreground">
              เพิ่ม/ลบ/แก้ไข บัตรและรายการสินค้าทั้งหมด
            </p>
          </div>
          <Button variant="gold" onClick={startCreate}>
            <Plus className="h-4 w-4" /> เพิ่มสินค้า
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-10 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> กำลังโหลด...
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Package className="h-10 w-10 mx-auto mb-2 opacity-50" />
            ยังไม่มีสินค้า — กดปุ่ม "เพิ่มสินค้า"
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gold/30">
            <table className="w-full text-sm">
              <thead className="bg-card/60 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-left">สินค้า</th>
                  <th className="px-3 py-3 text-left hidden md:table-cell">ประเภท</th>
                  <th className="px-3 py-3 text-right">ราคา</th>
                  <th className="px-3 py-3 text-right">รหัสคงเหลือ</th>
                  <th className="px-3 py-3 text-center">สถานะ</th>
                  <th className="px-3 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => {
                  const low =
                    (p.available_codes ?? 0) < LOW_STOCK_THRESHOLD &&
                    p.type === "voucher";
                  return (
                    <tr
                      key={p.id}
                      className="border-t border-gold/15 hover:bg-primary/5"
                    >
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg object-cover border border-gold/40"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded-lg bg-gradient-gold-soft border border-gold/40 flex items-center justify-center">
                              <Package className="h-4 w-4 text-primary" />
                            </div>
                          )}
                          <div>
                            <div className="font-semibold">{p.name}</div>
                            {p.description && (
                              <div className="text-xs text-muted-foreground line-clamp-1 max-w-[260px]">
                                {p.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 hidden md:table-cell capitalize text-muted-foreground">
                        {p.type}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-gradient-gold whitespace-nowrap">
                        {Number(p.price).toLocaleString()}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {p.type === "voucher" ? (
                          <span
                            className={`font-bold ${low ? "text-destructive" : "text-success"}`}
                          >
                            {p.available_codes}
                            {low && (
                              <AlertTriangle className="inline h-3.5 w-3.5 ml-1" />
                            )}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Badge
                          className={
                            p.active
                              ? "bg-success/20 text-success border-success/40"
                              : "bg-muted/40 text-muted-foreground"
                          }
                        >
                          {p.active ? "ใช้งาน" : "ปิด"}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          {p.type === "voucher" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setCodesFor(p)}
                            >
                              <KeyRound className="h-3.5 w-3.5" /> รหัส
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditing(p)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-destructive text-destructive"
                            onClick={() => remove(p)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing?.id ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
            </DialogTitle>
            <DialogDescription>
              ตั้งชื่อ ราคา (เครดิต) ประเภท และรูปภาพของสินค้า
            </DialogDescription>
          </DialogHeader>

          {editing && (
            <div className="space-y-3">
              <div>
                <label className="text-xs text-muted-foreground">ชื่อสินค้า</label>
                <Input
                  value={editing.name ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                  placeholder="เช่น Razer Gold 500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">
                    ราคา (เครดิต)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={editing.price ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, price: Number(e.target.value) })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground">ค่าธรรมเนียม (เครดิต/ชิ้น)</label>
                  <Input
                    type="number"
                    min={0}
                    value={editing.service_fee ?? 0}
                    onChange={(e) => setEditing({ ...editing, service_fee: Number(e.target.value) })}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground">ประเภท</label>
                  <Select
                    value={editing.type ?? "voucher"}
                    onValueChange={(v) => setEditing({ ...editing, type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="voucher">บัตรเงินสด (มีรหัส)</SelectItem>
                      <SelectItem value="topup">เติมเกม (Manual)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <label className="text-xs text-muted-foreground">
                  คำอธิบาย
                </label>
                <Textarea
                  rows={2}
                  value={editing.description ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground">
                  URL รูปภาพ
                </label>
                <div className="flex gap-2">
                  <Input
                    value={editing.image_url ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, image_url: e.target.value })
                    }
                    placeholder="https://..."
                  />
                  <label className="cursor-pointer">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={uploading}
                      asChild
                    >
                      <span>
                        {uploading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                      </span>
                    </Button>
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                </div>
                {editing.image_url && (
                  <img
                    src={editing.image_url}
                    alt="preview"
                    className="mt-2 h-24 rounded-lg border border-gold/40"
                  />
                )}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={editing.active ?? true}
                  onChange={(e) =>
                    setEditing({ ...editing, active: e.target.checked })
                  }
                />
                เปิดขายสินค้านี้
              </label>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              ยกเลิก
            </Button>
            <Button variant="gold" onClick={save} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} บันทึก
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CodesDialog
        product={codesFor}
        onClose={() => {
          setCodesFor(null);
          load();
        }}
      />
    </div>
  );
};

const CodesDialog = ({
  product,
  onClose,
}: {
  product: Product | null;
  onClose: () => void;
}) => {
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [bulk, setBulk] = useState("");

  const load = async () => {
    if (!product) return;
    setLoading(true);
    try {
      const result = await adminAction<{ codes: CodeRow[] }>("list_voucher_codes", {
        product_id: product.id,
      });
      setCodes(result.codes ?? []);
    } catch (error: any) {
      toast.error("โหลดรหัสไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    setLoading(false);
  };

  useEffect(() => {
    if (product) load();
    else setCodes([]);
  }, [product?.id]);

  const importCodes = async () => {
    if (!product) return;
    const lines = bulk
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return toast.error("กรุณาวางรหัส");

    const rows = lines.map((line) => {
      const [pin, serial] = line.split(/[,;\t|]/).map((s) => s?.trim() || "");
      return { product_id: product.id, pin, serial: serial || null };
    });

    try {
      await adminAction("import_voucher_codes", { product_id: product.id, codes: rows });
    } catch (error: any) {
      return toast.error("นำเข้าไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    toast.success(`นำเข้า ${rows.length} รหัสสำเร็จ`);
    setBulk("");
    load();
  };

  const remove = async (id: string) => {
    try {
      await adminAction("delete_voucher_code", { code_id: id });
    } catch (error: any) {
      return toast.error("ลบไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    load();
  };

  const available = codes.filter((c) => !c.used).length;

  return (
    <Dialog open={!!product} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>คลังรหัส: {product?.name}</DialogTitle>
          <DialogDescription>
            พร้อมขาย{" "}
            <span className="font-bold text-success">{available}</span> รหัส •
            ใช้แล้ว{" "}
            <span className="font-bold text-muted-foreground">
              {codes.length - available}
            </span>{" "}
            รหัส
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <label className="text-xs text-muted-foreground">
            นำเข้าหลายรหัส (1 บรรทัด/รหัส, รูปแบบ: PIN หรือ PIN,SERIAL)
          </label>
          <Textarea
            rows={4}
            placeholder={"1234567890123456\n9876543210987654,SN001"}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            className="font-mono text-xs"
          />
          <Button variant="gold" size="sm" onClick={importCodes}>
            <Plus className="h-4 w-4" /> นำเข้ารหัส
          </Button>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-lg border border-gold/30">
          {loading ? (
            <div className="text-center py-6 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin inline mr-2" /> กำลังโหลด
            </div>
          ) : codes.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground text-sm">
              ยังไม่มีรหัสในคลัง
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead className="bg-card/60 text-muted-foreground sticky top-0">
                <tr>
                  <th className="px-2 py-2 text-left">PIN</th>
                  <th className="px-2 py-2 text-left">Serial</th>
                  <th className="px-2 py-2 text-center">สถานะ</th>
                  <th className="px-2 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {codes.map((c) => (
                  <tr key={c.id} className="border-t border-gold/15">
                    <td className="px-2 py-2 font-mono">{c.pin}</td>
                    <td className="px-2 py-2 font-mono text-muted-foreground">
                      {c.serial ?? "-"}
                    </td>
                    <td className="px-2 py-2 text-center">
                      {c.used ? (
                        <Badge className="bg-muted/40 text-muted-foreground">
                          ขายแล้ว
                        </Badge>
                      ) : (
                        <Badge className="bg-success/20 text-success border-success/40">
                          พร้อมขาย
                        </Badge>
                      )}
                    </td>
                    <td className="px-2 py-2 text-right">
                      {!c.used && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => remove(c.id)}
                        >
                          <Trash2 className="h-3 w-3 text-destructive" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            ปิด
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
