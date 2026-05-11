import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/context/CartContext";
import { WalletProvider } from "@/context/WalletContext";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Vouchers from "./pages/Vouchers.tsx";
import Topup from "./pages/Topup.tsx";
import Cart from "./pages/Cart.tsx";
import Checkout from "./pages/Checkout.tsx";
import Gacha from "./pages/Gacha.tsx";
import Wallet from "./pages/Wallet.tsx";
import Login from "./pages/Login.tsx";
import Privacy from "./pages/Privacy.tsx";
import GoldBoard from "./pages/GoldBoard.tsx";
import Admin from "./pages/Admin.tsx";
import MyVouchers from "./pages/MyVouchers.tsx";
import Lottery from "./pages/Lottery.tsx";
import LotteryThai from "./pages/LotteryThai.tsx";
import LotteryLao from "./pages/LotteryLao.tsx";
import Contact from "./pages/Contact.tsx";
import Game from "./pages/Game.tsx";
import History from "./pages/History.tsx";
import AuthCallback from "./pages/AuthCallback.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <BrowserRouter>
        <AuthProvider>
          <WalletProvider>
            <CartProvider>
              <Toaster />
              <Sonner theme="dark" position="top-center" />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/vouchers" element={<Vouchers />} />
                <Route path="/topup" element={<Topup />} />
                <Route path="/cart" element={<Cart />} />
                <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
                <Route path="/gacha" element={<Gacha />} />
                <Route path="/wallet" element={<ProtectedRoute><Wallet /></ProtectedRoute>} />
                <Route path="/my-vouchers" element={<ProtectedRoute><MyVouchers /></ProtectedRoute>} />
                <Route path="/login" element={<Login />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/board" element={<GoldBoard />} />
                <Route path="/admin" element={<ProtectedRoute requireAdmin><Admin /></ProtectedRoute>} />
                <Route path="/lottery" element={<Lottery />} />
                <Route path="/lottery/thai" element={<LotteryThai />} />
                <Route path="/lottery/lao" element={<LotteryLao />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/game" element={<Game />} />
                <Route path="/history" element={<ProtectedRoute><History /></ProtectedRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </CartProvider>
          </WalletProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
