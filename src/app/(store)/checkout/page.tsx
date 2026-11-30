import type { Metadata } from "next";
import { CheckoutForm } from "@/components/cart/CheckoutForm";
import { availablePaymentMethods, getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const settings = await getSettings();
  return (
    <div className="container-x py-8">
      <h1 className="text-3xl font-extrabold">Checkout</h1>
      <CheckoutForm paymentMethods={availablePaymentMethods(settings)} />
    </div>
  );
}
