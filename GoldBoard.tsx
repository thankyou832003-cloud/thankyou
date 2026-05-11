import { Layout } from "@/components/Layout";
import { Gamepad2 } from "lucide-react";

const Game = () => (
  <Layout>
    <section className="container py-20 text-center">
      <Gamepad2 className="h-16 w-16 mx-auto text-primary mb-4" />
      <h1 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-3">เติมเกม</h1>
      <p className="text-muted-foreground">ระบบกำลังพัฒนา เร็วๆ นี้</p>
    </section>
  </Layout>
);

export default Game;
