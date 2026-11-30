import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { getSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Contact Us" };

export default async function ContactPage() {
  const { contact: c } = await getSettings();
  const items = [
    c.phone && { icon: Phone, label: "Call us", value: c.phone, href: `tel:${c.phone.replace(/\s/g, "")}` },
    c.whatsapp && { icon: MessageCircle, label: "WhatsApp", value: c.whatsapp, href: `https://wa.me/${c.whatsapp.replace(/\D/g, "")}` },
    c.email && { icon: Mail, label: "Email", value: c.email, href: `mailto:${c.email}` },
    c.address && { icon: MapPin, label: "Visit us", value: c.address, href: c.mapUrl || undefined },
    c.hours && { icon: Clock, label: "Working hours", value: c.hours },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href?: string }[];

  return (
    <div>
      <section className="bg-surface">
        <div className="container-x py-10">
          <Breadcrumbs items={[{ label: "Contact Us" }]} />
          <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Contact Us</h1>
          <p className="mt-2 text-lg text-ink-700">Questions about a product, an order or a custom job? We&apos;re here to help.</p>
        </div>
      </section>
      <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_1.4fr]">
        <ul className="space-y-4">
          {items.map(({ icon: Icon, label, value, href }) => (
            <li key={label} className="card flex items-start gap-4 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-50"><Icon className="h-5 w-5 text-navy-700" /></span>
              <div>
                <p className="text-sm text-ink-500">{label}</p>
                {href ? <a href={href} className="font-semibold hover:text-navy-700" target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{value}</a> : <p className="font-semibold">{value}</p>}
              </div>
            </li>
          ))}
        </ul>
        <div>
          <h2 className="mb-4 text-2xl font-bold">Send us a message</h2>
          <EnquiryForm type="contact" submitLabel="Send message" />
        </div>
      </div>
    </div>
  );
}
