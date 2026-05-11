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
  Save,
  Crown,
  Gift,
  ChevronRight,
  ChevronLeft,
  Upload,
} from "lucide-react";

type Box = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  cost: number;
  active: boolean;
  sort_order: number;
};

type Item = {
  id: string;
  box_id: string;
  name: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  value: number;
  chance: number;
  weight: number;
  image_url: string | null;
  product_id: string | null;
  active: boolean;
};

type Product = { id: string; name: string; type: string };

const RARITY_OPTS: Item["rarity"][] = ["common", "rare", "epic", "legendary"];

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

export const GachaBoxesAdmin = () => {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBox, setSelectedBox] = useState<Box | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [boxDialog, setBoxDialog] = useState(false);
  const [editBox, setEditBox] = useState<Partial<Box> | null>(null);
  const [itemDialog, setItemDialog] = useState(false);
  const [editItem, setEditItem] = useState<Partial<Item> | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadBoxes = async () => {
    setLoading(true);
    try {
      const result = await adminAction<{ boxes: Box[] }>("list_gacha_boxes");
      setBoxes(result.boxes ?? []);
    } catch (error: any) {
      toast.error("โหลดกล่องสุ่มไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    setLoading(false);
  };

  const loadItems = async (boxId: string) => {
    try {
      const result = await adminAction<{ items: Item[] }>("list_gacha_items", { box_id: boxId });
      setItems(result.items ?? []);
    } catch (error: any) {
      toast.error("โหลดรางวัลไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
  };

  const loadProducts = async () => {
    try {
      const result = await adminAction<{ products: Product[] }>("list_gacha_products");
      setProducts(result.products ?? []);
    } catch {
      setProducts([]);
    }
  };

  useEffect(() => {
    loadBoxes();
    loadProducts();
  }, []);

  useEffect(() => {
    if (selectedBox) loadItems(selectedBox.id);
  }, [selectedBox]);

  const saveBox = async () => {
    if (!editBox?.name) return toast.error("กรอกชื่อกล่อง");
    if (!editBox.cost || editBox.cost < 1) return toast.error("ราคาต้องมากกว่า 0");
    const payload = {
      name: editBox.name,
      description: editBox.description || null,
      image_url: editBox.image_url || null,
      cost: Number(editBox.cost),
      active: editBox.active ?? true,
      sort_order: editBox.sort_order ?? 0,
    };
    try {
      await adminAction("save_gacha_box", { box: { ...payload, id: editBox.id } });
    } catch (error: any) {
      return toast.error("บันทึกไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    toast.success("บันทึกกล่องแล้ว");
    setBoxDialog(false);
    setEditBox(null);
    loadBoxes();
  };

  const deleteBox = async (id: string) => {
    if (!confirm("ลบกล่องนี้? รางวัลในกล่องจะถูกลบทั้งหมด")) return;
    try {
      await adminAction("delete_gacha_box", { box_id: id });
    } catch (error: any) {
      return toast.error(error?.message ?? "ลบไม่สำเร็จ");
    }
    toast.success("ลบแล้ว");
    if (selectedBox?.id === id) setSelectedBox(null);
    loadBoxes();
  };

  const handleBoxImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `boxes/${Date.now()}.${ext}`;
      const { error } = await withDbRetry(() => supabase.storage.from("product-images").upload(path, file));
      if (error) throw error;
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      setEditBox((b) => ({ ...(b || {}), image_url: data.publicUrl }));
      toast.success("อัปโหลดรูปแล้ว");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleItemImageUpload = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop();
      const path = `gacha-items/${Date.now()}.${ext}`;
      const { error } = await withDbRetry(() => supabase.storage.from("product-images").upload(path, file));
      if (error) throw error;
      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      setEditItem((it) => ({ ...(it || {}), image_url: data.publicUrl }));
      toast.success("อัปโหลดรูปแล้ว");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUploading(false);
    }
  };

  const totalChance = items
    .filter((i) => i.active)
    .reduce((s, i) => s + Number(i.chance || 0), 0);

  const saveItem = async () => {
    if (!editItem?.name) return toast.error("กรอกชื่อรางวัล");
    if (!selectedBox) return;
    const payload = {
      box_id: selectedBox.id,
      name: editItem.name,
      rarity: editItem.rarity || "common",
      value: Number(editItem.value || 0),
      chance: Number(editItem.chance || 0),
      weight: Number(editItem.chance || 0),
      image_url: editItem.image_url || null,
      product_id: editItem.product_id || null,
      active: editItem.active ?? true,
    };
    try {
      await adminAction("save_gacha_item", { item: { ...payload, id: editItem.id } });
    } catch (error: any) {
      return toast.error("บันทึกไม่สำเร็จ: " + (error?.message ?? "unknown"));
    }
    toast.success("บันทึกรางวัลแล้ว");
    setItemDialog(false);
    setEditItem(null);
    loadItems(selectedBox.id);
  };

  const deleteItem = async (id: string) => {
    if (!confirm("ลบรางวัลนี้?")) return;
    try {
      await adminAction("delete_gacha_item", { item_id: id });
    } catch (error: any) {
      return toast.error(error?.message ?? "ลบไม่สำเร็จ");
    }
    toast.success("ลบแล้ว");
    if (selectedBox) loadItems(selectedBox.id);
  };

  const saveAllChances = async () => {
    if (Math.abs(totalChance - 100) > 0.01) {
      return toast.error(`ผลรวมต้องเท่ากับ 100% (ตอนนี้ ${totalChance.toFixed(2)}%)`);
    }
    toast.success("ผลรวม 100% — บันทึกอัตโนมัติทุกครั้งที่แก้ไข");
  };

  if (loading) {
    return (
      <div className="card-luxe p-8 text-center">
        <Loader2 className="h-6 w-6 animate-spin inline" />
      </div>
    );
  }

  // Detail view (items in selected box)
  if (selectedBox) {
    return (
      <div className="space-y-4">
        <div className="card-luxe p-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={() => setSelectedBox(null)}>
                <ChevronLeft className="h-4 w-4" /> กลับ
              </Button>
              <div>
                <h2 className="font-bold text-lg">{selectedBox.name}</h2>
                <p className="text-xs text-muted-foreground">
                  ราคา {selectedBox.cost} เครดิต/ครั้ง
                </p>
              </div>
            </div>
            <Button
              variant="gold"
              onClick={() => {
                setEditItem({ rarity: "common", chance: 0, value: 0, active: true });
                setItemDialog(true);
              }}
            >
              <Plus className="h-4 w-4" /> เพิ่มรางวัล
            </Button>
          </div>
        </div>

        <div className="card-luxe p-5">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <h3 className="font-bold">รางวัลในกล่อง ({items.length})</h3>
              <p
                className={`text-xs ${
                  Math.abs(totalChance - 100) < 0.01
                    ? "text-emerald-500"
                    : "text-destructive"
                }`}
              >
                ผลรวมโอกาส: {totalChance.toFixed(2)}%{" "}
                {Math.abs(totalChance - 100) < 0.01 ? "✓ ครบ 100%" : "(ต้องเท่ากับ 100%)"}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={saveAllChances}>
              <Save className="h-4 w-4" /> ตรวจสอบ
            </Button>
          </div>

          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              ยังไม่มีรางวัล กดเพิ่มรางวัลด้านบน
            </p>
          ) : (
            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center gap-3 rounded-lg border border-gold/30 bg-card/40 p-3 flex-wrap"
                >
                  {it.image_url ? (
                    <img
                      src={it.image_url}
                      alt={it.name}
                      className="h-12 w-12 rounded object-cover"
                    />
                  ) : (
                    <div className="h-12 w-12 rounded bg-muted flex items-center justify-center">
                      <Gift className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-[180px]">
                    <div className="font-semibold flex items-center gap-2">
                      {it.name}
                      {!it.active && <Badge variant="secondary">ปิด</Badge>}
                      {it.product_id && (
                        <Badge variant="outline" className="text-xs">
                          🎫 บัตรเติมเงิน
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {it.rarity} • มูลค่า ฿{Number(it.value).toLocaleString()} •{" "}
                      {Number(it.chance).toFixed(2)}%
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditItem(it);
                        setItemDialog(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => deleteItem(it.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Item dialog */}
        <Dialog open={itemDialog} onOpenChange={setItemDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editItem?.id ? "แก้ไขรางวัล" : "เพิ่มรางวัล"}</DialogTitle>
              <DialogDescription>
                ตั้งชื่อรางวัล โอกาสได้ และผูกกับสินค้าบัตรเติมเงินหากต้องการส่งรหัสอัตโนมัติ
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">ชื่อรางวัล</label>
                <Input
                  value={editItem?.name || ""}
                  onChange={(e) =>
                    setEditItem({ ...(editItem || {}), name: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">ระดับความหายาก</label>
                  <Select
                    value={editItem?.rarity || "common"}
                    onValueChange={(v) =>
                      setEditItem({ ...(editItem || {}), rarity: v as Item["rarity"] })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RARITY_OPTS.map((r) => (
                        <SelectItem key={r} value={r}>
                          {r}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium">มูลค่า (บาท)</label>
                  <Input
                    type="number"
                    value={editItem?.value ?? 0}
                    onChange={(e) =>
                      setEditItem({
                        ...(editItem || {}),
                        value: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">โอกาส (%)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={editItem?.chance ?? 0}
                  onChange={(e) =>
                    setEditItem({
                      ...(editItem || {}),
                      chance: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">ผูกบัตรเติมเงิน (ส่งรหัสอัตโนมัติ)</label>
                <Select
                  value={editItem?.product_id || "none"}
                  onValueChange={(v) =>
                    setEditItem({
                      ...(editItem || {}),
                      product_id: v === "none" ? null : v,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="ไม่ผูก" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— ไม่ผูก —</SelectItem>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium">รูปภาพ</label>
                <div className="flex gap-2 items-center">
                  {editItem?.image_url && (
                    <img
                      src={editItem.image_url}
                      className="h-12 w-12 rounded object-cover"
                    />
                  )}
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleItemImageUpload(f);
                    }}
                    disabled={uploading}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="item-active"
                  checked={editItem?.active ?? true}
                  onChange={(e) =>
                    setEditItem({ ...(editItem || {}), active: e.target.checked })
                  }
                />
                <label htmlFor="item-active" className="text-sm">
                  เปิดใช้งาน
                </label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setItemDialog(false)}>
                ยกเลิก
              </Button>
              <Button variant="gold" onClick={saveItem}>
                <Save className="h-4 w-4" /> บันทึก
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // List view (boxes)
  return (
    <div className="space-y-4">
      <div className="card-luxe p-5 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="font-bold text-lg">จัดการกล่องสุ่ม</h2>
          <p className="text-xs text-muted-foreground">
            สร้างกล่องสุ่มได้ไม่จำกัด ตั้งราคาและรางวัลแยกแต่ละกล่อง
          </p>
        </div>
        <Button
          variant="gold"
          onClick={() => {
            setEditBox({ cost: 99, active: true, sort_order: 0 });
            setBoxDialog(true);
          }}
        >
          <Plus className="h-4 w-4" /> สร้างกล่องใหม่
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {boxes.map((b) => (
          <div key={b.id} className="card-luxe p-4 flex items-center gap-3">
            {b.image_url ? (
              <img src={b.image_url} className="h-16 w-16 rounded object-cover" />
            ) : (
              <div className="h-16 w-16 rounded bg-gradient-gold/20 flex items-center justify-center">
                <Crown className="h-7 w-7 text-primary" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="font-semibold flex items-center gap-2">
                {b.name}
                {!b.active && <Badge variant="secondary">ปิด</Badge>}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {b.description || "—"}
              </div>
              <div className="text-sm text-primary font-bold mt-1">
                {b.cost} เครดิต/ครั้ง
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <Button
                size="sm"
                variant="gold"
                onClick={() => setSelectedBox(b)}
                title="จัดการรางวัล"
              >
                <Gift className="h-3.5 w-3.5" /> รางวัล <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setEditBox(b);
                    setBoxDialog(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => deleteBox(b.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        ))}
        {boxes.length === 0 && (
          <div className="card-luxe p-8 text-center text-sm text-muted-foreground md:col-span-2">
            ยังไม่มีกล่องสุ่ม
          </div>
        )}
      </div>

      {/* Box dialog */}
      <Dialog open={boxDialog} onOpenChange={setBoxDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editBox?.id ? "แก้ไขกล่อง" : "สร้างกล่องใหม่"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-sm font-medium">ชื่อกล่อง</label>
              <Input
                value={editBox?.name || ""}
                onChange={(e) =>
                  setEditBox({ ...(editBox || {}), name: e.target.value })
                }
              />
            </div>
            <div>
              <label className="text-sm font-medium">คำอธิบาย</label>
              <Textarea
                value={editBox?.description || ""}
                onChange={(e) =>
                  setEditBox({ ...(editBox || {}), description: e.target.value })
                }
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">ราคา (เครดิต/ครั้ง)</label>
                <Input
                  type="number"
                  value={editBox?.cost ?? 99}
                  onChange={(e) =>
                    setEditBox({
                      ...(editBox || {}),
                      cost: parseFloat(e.target.value) || 0,
                    })
                  }
                />
              </div>
              <div>
                <label className="text-sm font-medium">ลำดับ</label>
                <Input
                  type="number"
                  value={editBox?.sort_order ?? 0}
                  onChange={(e) =>
                    setEditBox({
                      ...(editBox || {}),
                      sort_order: parseInt(e.target.value) || 0,
                    })
                  }
                />
              </div>
            </div>
            <div className="rounded-lg border border-gold/30 bg-card/40 p-3 text-xs text-muted-foreground">
              ✨ รูปกล่องใช้รูปกล่องสมบัติทองคำมาตรฐานของระบบโดยอัตโนมัติ (มีเอฟเฟคเรืองแสงและลอย) — ไม่ต้องอัปโหลด
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="box-active"
                checked={editBox?.active ?? true}
                onChange={(e) =>
                  setEditBox({ ...(editBox || {}), active: e.target.checked })
                }
              />
              <label htmlFor="box-active" className="text-sm">
                เปิดใช้งาน
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBoxDialog(false)}>
              ยกเลิก
            </Button>
            <Button variant="gold" onClick={saveBox}>
              <Save className="h-4 w-4" /> บันทึก
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
