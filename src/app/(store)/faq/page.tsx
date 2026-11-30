import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { getFaqs } from "@/services/content";

export const metadata: Metadata = { title: "FAQ", description: "Answers to common questions about ordering, artwork, delivery and payment." };

export default async function FaqPage() {
  const faqs = await getFaqs();
  const groups = [...new Set(faqs.map((f) => f.group))];
  return (
    <div>
      <section className="bg-surface">
        <div className="container-x py-10">
          <Breadcrumbs items={[{ label: "FAQ" }]} />
          <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">Frequently Asked Questions</h1>
          <p className="mt-2 text-lg text-ink-700">Can&apos;t find your answer? <Link href="/contact" className="text-brand-600 underline">Contact us</Link>.</p>
        </div>
      </section>
      <div className="container-x grid max-w-5xl gap-10 py-10 lg:grid-cols-[200px_1fr]">
        <nav className="hidden lg:block">
          <ul className="sticky top-44 space-y-1">
            {groups.map((g) => (
              <li key={g}><a href={`#${g.toLowerCase()}`} className="block rounded-md px-3 py-2 text-sm font-medium text-ink-700 hover:bg-navy-50 hover:text-navy-700">{g}</a></li>
            ))}
          </ul>
        </nav>
        <div className="space-y-10">
          {groups.map((g) => (
            <section key={g} id={g.toLowerCase()} className="scroll-mt-44">
              <h2 className="mb-3 text-xl font-bold">{g}</h2>
              <div className="divide-y rounded-2xl border">
                {faqs.filter((f) => f.group === g).map((f) => (
                  <details key={f._id} className="group p-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                      {f.question}
                      <ChevronDown className="h-4 w-4 shrink-0 transition group-open:rotate-180" />
                    </summary>
                    <p className="mt-2 leading-relaxed text-ink-700">{f.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          {faqs.length === 0 && <p className="text-ink-500">No FAQs yet.</p>}
        </div>
      </div>
    </div>
  );
}
