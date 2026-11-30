import Link from "next/link";
import { Glyph } from "@/components/ui/Glyph";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-navy-50 text-navy-600"><Glyph value="printer" className="h-10 w-10" /></span>
      <h1 className="mt-4 text-3xl font-extrabold">Page not found</h1>
      <p className="mt-2 text-ink-500">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <div className="mt-6 flex gap-3">
        <Link href="/" className="btn-primary">Go home</Link>
        <Link href="/products" className="btn-outline">Browse products</Link>
      </div>
    </div>
  );
}
