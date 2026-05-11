import { useEffect, useState } from "react";
import { Layout } from "@/components/Layout";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { History as HistoryIcon } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type Tx = {
  id: string;
  type: string;
  amount: number;
  status: string;
  note: string | null;
  ref: string | null;
  created_at: string;
};

const typeLabel: Record<string, string> = {
  deposit: "ฝากเงิน",
  withdraw: "ถอนเงิน",
  purchase: "ซื้อสินค้า",
  refund: "คืนเงิน",
  reward: "รางวัล",
  adjust: "ปรับยอด",
};

const History = () => {
  const { user } = useAuth();
  const [rows, setRows] = useState<Tx[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data, error } = await supabase
        .from("wallet_transactions")
        .select("id,type,amount,status,note,ref,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(200);
      if (!error && data) setRows(data as Tx[]);
      setLoading(false);
    })();
  }, [user]);

  return (
    <Layout>
      <section className="container py-10 max-w-5xl">
        <div className="flex items-center gap-3 mb-6">
          <HistoryIcon className="h-7 w-7 text-primary" />
          <h1 className="font-display text-2xl md:text-4xl font-bold text-gradient-gold">
            ประวัติธุรกรรม
          </h1>
        </div>

        <div className="card-luxe p-2 md:p-4 overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>วันเวลา</TableHead>
                <TableHead>ประเภท</TableHead>
                <TableHead>รายละเอียด</TableHead>
                <TableHead className="text-right">จำนวนเงิน</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">กำลังโหลด...</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">ยังไม่มีประวัติธุรกรรม</TableCell></TableRow>
              ) : rows.map((r) => {
                const positive = Number(r.amount) >= 0;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs whitespace-nowrap">
                      {new Date(r.created_at).toLocaleString("th-TH")}
                    </TableCell>
                    <TableCell>{typeLabel[r.type] ?? r.type}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.note || r.ref || "-"}
                    </TableCell>
                    <TableCell className={`text-right font-bold ${positive ? "text-success" : "text-destructive"}`}>
                      {positive ? "+" : ""}{Number(r.amount).toLocaleString()}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    </Layout>
  );
};

export default History;
