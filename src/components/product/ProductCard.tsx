import Link from "next/link";
import { Clock, Star } from "lucide-react";
import { ProductImage } from "./ProductImage";
import { formatPrice } from "@/utils/format";
import type { ProductDTO } from "@/types";

export function ProductCard({ product, currency }: { product: ProductDTO & { startingPrice?: number }; currency: string }) {
  const p = product;
  return (
    <Link
      href={`/product/${p.slug}`}
      data-spot
      data-tilt
      className="group card-lift flex flex-col overflow-hidden rounded-3xl border border-slate-200/70 bg-white p-2 shadow-soft hover:border-navy-200"
    >
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl">
        <ProductImage
          src={p.images[0]}
          alt={p.name}
          icon={p.categoryInfo?.icon}
          color={p.categoryInfo?.color}
          className="transition-transform duration-500 ease-out group-hover:scale-110"
        />
        {p.pricing.discountPercent > 0 && (
          <span className="animate-pop-in absolute top-3 left-3 rounded-full bg-accent-500 shadow-sm px-2.5 py-1 text-xs font-bold text-white">
            {p.pricing.discountPercent}% OFF
          </span>
        )}
        {!p.inStock && (
          <span className="absolute top-3 right-3 rounded-full bg-ink-900/80 px-2.5 py-1 text-xs font-semibold text-white">Out of stock</span>
        )}
      </div>
      <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-2">
        {p.categoryInfo && <p className="text-[11px] font-semibold tracking-wide text-navy-600 uppercase">{p.categoryInfo.name}</p>}
        <h3 className="mt-1 font-bold text-ink-900 group-hover:text-navy-700">{p.name}</h3>
        {p.rating > 0 && (
          <p className="mt-1 flex items-center gap-1 text-xs text-ink-500">
            <Star className="h-3.5 w-3.5 fill-sun-400 text-sun-400" /> {p.rating.toFixed(1)} ({p.reviewCount})
          </p>
        )}
        <div className="mt-auto flex items-end justify-between pt-3">
          <div>
            <p className="text-[11px] text-ink-500">From {p.pricing.minQuantity} pcs</p>
            <p className="text-lg font-extrabold text-ink-900">{formatPrice(p.startingPrice ?? 0, currency)}</p>
          </div>
          <span className="flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-[11px] font-medium text-ink-500">
            <Clock className="h-3 w-3" /> {p.deliveryTime.minDays}–{p.deliveryTime.maxDays}d
          </span>
        </div>
      </div>
    </Link>
  );
}
