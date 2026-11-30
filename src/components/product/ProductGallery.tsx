"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ProductImage } from "./ProductImage";

export function ProductGallery({ images, name, icon, color }: { images: string[]; name: string; icon?: string; color?: string }) {
  const [active, setActive] = useState(0);
  return (
    <div>
      <div className="aspect-square overflow-hidden rounded-2xl border border-gray-200">
        <ProductImage src={images[active]} alt={name} icon={icon} color={color} />
      </div>
      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {images.map((src, i) => (
            <button
              key={src + i}
              onClick={() => setActive(i)}
              className={`aspect-square overflow-hidden rounded-lg border-2 ${i === active ? "border-navy-700" : "border-transparent"}`}
              aria-label={`Show image ${i + 1}`}
            >
              <img src={src} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
