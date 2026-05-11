import { Link, NavLink, useNavigate } from "react-router-dom";
import { useCart } from "@/context/CartContext";
import { useWallet } from "@/context/WalletContext";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Crown, ShoppingCart, Wallet, Menu, Sparkles, Hash, Gamepad2, Shield, LogOut, Ticket, History as HistoryIcon, User } from "lucide-react";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const baseNav = [
  { to: "/vouchers", label: "บัตรทรู", icon: Sparkles },
  { to: "/topup", label: "เติมเกม", icon: Gamepad2 },
  { to: "/gacha", label: "สุ่มกล่อง", icon: Crown },
  { to: "/board", label: "เบอร์เงิน", icon: Hash },
];

export const Navbar = () => {
  const { count } = useCart();
  const { balance } = useWallet();
  const { user, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState<string>("");
  const navigate = useNavigate();
  const navItems = isAdmin ? [...baseNav, { to: "/admin", label: "Admin", icon: Shield }] : baseNav;

  useEffect(() => {
    if (!user) { setDisplayName(""); return; }
    (async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      setDisplayName(data?.display_name || user.email?.split("@")[0] || "ผู้ใช้");
    })();
  }, [user]);

  return (
    <header className="sticky top-0 z-50 border-b border-gold bg-background/80 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link to="/" className="flex items-center gap-2 group shrink-0">
          <div className="relative">
            <Crown className="h-7 w-7 text-primary transition-smooth group-hover:scale-110" />
            <div className="absolute inset-0 blur-md bg-primary/40 -z-10" />
          </div>
          <span className="font-display text-xl font-bold text-gradient-gold">GOLDPAY</span>
        </Link>

        {/* Desktop nav links — only when NOT logged in */}
        {!user && (
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-smooth ${
                    isActive
                      ? "bg-primary/15 text-primary glow-gold-sm"
                      : "text-foreground/80 hover:bg-primary/10 hover:text-primary"
                  }`
                }
              >
                <n.icon className="h-4 w-4" />
                {n.label}
              </NavLink>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {user ? (
            <>
              {/* UserInfo: name + credit + history */}
              <div className="hidden sm:flex items-center gap-2 rounded-lg border border-gold bg-card/60 px-3 py-1.5">
                <User className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground/90 max-w-[120px] truncate">{displayName}</span>
                <span className="h-4 w-px bg-border" />
                <Wallet className="h-4 w-4 text-primary" />
                <span className="font-bold text-gradient-gold text-sm">{balance.toLocaleString()}</span>
              </div>
              {/* Mobile compact credit chip */}
              <Link to="/wallet" className="sm:hidden flex items-center gap-1.5 rounded-lg border border-gold bg-card/60 px-2.5 py-1.5">
                <Wallet className="h-3.5 w-3.5 text-primary" />
                <span className="font-bold text-gradient-gold text-xs">{balance.toLocaleString()}</span>
              </Link>
              <Link to="/history">
                <Button variant="luxe" size="icon" title="ประวัติธุรกรรม">
                  <HistoryIcon className="h-4 w-4" />
                </Button>
              </Link>
            </>
          ) : (
            <>
              <Link to="/cart" className="relative">
                <Button variant="luxe" size="icon">
                  <ShoppingCart className="h-5 w-5" />
                </Button>
                {count > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-gold text-[10px] font-bold text-primary-foreground">
                    {count}
                  </span>
                )}
              </Link>
              <Link to="/login" className="hidden sm:block">
                <Button variant="gold" size="sm">เข้าสู่ระบบ</Button>
              </Link>
            </>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="luxe" size="icon"><Menu className="h-5 w-5" /></Button>
            </SheetTrigger>
            <SheetContent side="right" className="bg-background border-gold w-72">
              <div className="mt-8 flex flex-col gap-2">
                {user && (
                  <div className="rounded-lg border border-gold bg-card/60 p-3 mb-2">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-primary" />
                      <span className="font-semibold truncate">{displayName}</span>
                    </div>
                    <div className="mt-1 text-sm text-muted-foreground">
                      ยอดเครดิต: <span className="text-gradient-gold font-bold">{balance.toLocaleString()}</span>
                    </div>
                  </div>
                )}
                {navItems.map((n) => (
                  <NavLink
                    key={n.to}
                    to={n.to}
                    onClick={() => setOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-4 py-3 text-base font-medium transition-smooth ${
                        isActive ? "bg-primary/15 text-primary" : "hover:bg-primary/10"
                      }`
                    }
                  >
                    <n.icon className="h-5 w-5" />
                    {n.label}
                  </NavLink>
                ))}
                <NavLink to="/wallet" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-4 py-3 hover:bg-primary/10">
                  <Wallet className="h-5 w-5 text-primary" /> วอลเล็ต
                </NavLink>
                <NavLink to="/history" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-4 py-3 hover:bg-primary/10">
                  <HistoryIcon className="h-5 w-5 text-primary" /> ประวัติธุรกรรม
                </NavLink>
                <NavLink to="/my-vouchers" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-4 py-3 hover:bg-primary/10">
                  <Ticket className="h-5 w-5 text-primary" /> บัตรของฉัน
                </NavLink>
                {user ? (
                  <Button variant="luxe" className="w-full mt-2" onClick={async () => { await signOut(); setOpen(false); navigate("/"); }}>
                    <LogOut className="h-4 w-4" /> ออกจากระบบ
                  </Button>
                ) : (
                  <NavLink to="/login" onClick={() => setOpen(false)} className="mt-2">
                    <Button variant="gold" className="w-full">เข้าสู่ระบบ</Button>
                  </NavLink>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};
