import { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Layout } from "@/components/Layout";
import { Crown, ShieldAlert } from "lucide-react";

export const ProtectedRoute = ({
  children,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireAdmin?: boolean;
}) => {
  const { user, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <Layout>
        <div className="container py-32 text-center">
          <Crown className="h-12 w-12 mx-auto text-primary animate-pulse" />
          <p className="mt-4 text-muted-foreground">กำลังตรวจสอบสิทธิ์...</p>
        </div>
      </Layout>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (requireAdmin && !isAdmin) {
    return (
      <Layout>
        <section className="container py-24 max-w-md text-center">
          <ShieldAlert className="h-16 w-16 mx-auto text-destructive mb-4" />
          <h1 className="font-display text-2xl font-bold text-gradient-gold mb-2">
            ไม่มีสิทธิ์เข้าถึง
          </h1>
          <p className="text-muted-foreground">
            หน้านี้สำหรับผู้ดูแลระบบเท่านั้น
          </p>
        </section>
      </Layout>
    );
  }

  return <>{children}</>;
};
