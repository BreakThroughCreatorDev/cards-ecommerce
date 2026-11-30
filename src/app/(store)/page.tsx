import { HeroCarousel } from "@/components/home/HeroCarousel";
import { FeaturedStrip } from "@/components/home/FeaturedStrip";
import { QuickOrder, type QuickProduct } from "@/components/home/QuickOrder";
import {
  CategoryGrid,
  FeaturedProducts,
  HowItWorks,
  MarqueeBand,
  StatsBand,
  PromoCard,
  PromotionsStrip,
  Testimonials,
  UploadCTA,
} from "@/components/home/Sections";
import { getSettings } from "@/services/settings";
import { getCategoryTree, listProducts } from "@/services/catalog";
import { getBanners, getPromotions, getTestimonials } from "@/services/content";
import { getFeaturedTiles, MAX_STRIP_TILES } from "@/services/featured";
import { tilesFromProducts } from "@/lib/featuredStrip";

export default async function HomePage() {
  const [settings, tree, banners, promotions, testimonials, featured, popular, adminTiles] = await Promise.all([
    getSettings(),
    getCategoryTree(),
    getBanners(),
    getPromotions(),
    getTestimonials(),
    listProducts({ featured: true, limit: 8 }),
    listProducts({ sort: "popular", limit: 20 }),
    getFeaturedTiles(),
  ]);

  const quickProducts: QuickProduct[] = popular.items.map((p) => ({
    _id: p._id,
    name: p.name,
    slug: p.slug,
    options: p.options,
    pricing: p.pricing,
  }));

  // Strip under the hero: the tiles set up in Admin → Website Content → Featured strip. Until some
  // exist, fall back to featured products topped up with popular ones.
  let stripTiles = adminTiles;
  if (!stripTiles) {
    const featuredIds = new Set(featured.items.map((p) => p._id));
    stripTiles = tilesFromProducts(
      [...featured.items, ...popular.items.filter((p) => !featuredIds.has(p._id))].slice(0, MAX_STRIP_TILES)
    );
  }
  // Lower grid shows popular items not already in the strip, so nothing repeats.
  const stripHrefs = new Set(stripTiles.map((t) => t.href));
  const moreProducts = popular.items.filter((p) => !stripHrefs.has(`/product/${p.slug}`)).slice(0, 8);

  return (
    <>
      <section className="container-x mt-5 grid gap-5 lg:grid-cols-[1fr_306px]">
        <HeroCarousel banners={banners} />
        <div className="flex flex-col gap-5">
          {settings.quickOrderEnabled && <QuickOrder products={quickProducts} />}
          <PromoCard promo={settings.promoCard} />
        </div>
      </section>
      <FeaturedStrip header={settings.featuredStrip} tiles={stripTiles} currency={settings.currency} />
      <MarqueeBand categories={tree} />
      <CategoryGrid categories={tree} />
      <PromotionsStrip promotions={promotions} />
      <StatsBand productCount={popular.total} categoryCount={tree.length} />
      <FeaturedProducts products={moreProducts} currency={settings.currency} />
      <HowItWorks steps={settings.howItWorks} />
      <Testimonials items={testimonials} />
      <UploadCTA />
    </>
  );
}
