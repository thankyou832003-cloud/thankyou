import { Layout } from "@/components/Layout";
import { MessageCircle } from "lucide-react";

const Contact = () => (
  <Layout>
    <section className="container py-20 text-center">
      <MessageCircle className="h-16 w-16 mx-auto text-primary mb-4" />
      <h1 className="font-display text-3xl md:text-5xl font-bold text-gradient-gold mb-3">ติดต่อทีมงาน</h1>
      <p className="text-muted-foreground">LINE: @goldpay • อีเมล: support@goldpay.co</p>
    </section>
  </Layout>
);

export default Contact;
