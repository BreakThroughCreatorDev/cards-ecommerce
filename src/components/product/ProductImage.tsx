/* eslint-disable @next/next/no-img-element */
import { cn } from "@/utils/format";
import { Glyph } from "@/components/ui/Glyph";

/**
 * Shows the product image, or — when the admin hasn't uploaded one yet — a branded
 * mock-up tile using the category colour and icon so listings never look broken.
 */
export function ProductImage({
  src,
  alt,
  icon,
  color = "#e8f0fe",
  className,
  iconClass,
}: {
  src?: string;
  alt: string;
  icon?: string;
  color?: string;
  className?: string;
  iconClass?: string;
}) {
  if (src) {
    return <img src={src} alt={alt} className={cn("h-full w-full object-cover", className)} loading="lazy" />;
  }
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("relative flex h-full w-full items-center justify-center overflow-hidden", className)}
      style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} var(--tint-amt), var(--tint-base)) 0%, var(--tint-base) 120%)` }}
    >
      <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-white/50" />
      <div className="absolute -top-4 -left-4 h-16 w-16 rounded-full bg-white/40" />
      <span className={cn("relative flex aspect-square w-[34%] max-w-40 items-center justify-center rounded-[28%] bg-white/70 text-navy-700 shadow-sm backdrop-blur", iconClass)}>
        <Glyph value={icon} className="h-1/2 w-1/2" strokeWidth={1.5} />
      </span>
    </div>
  );
}
