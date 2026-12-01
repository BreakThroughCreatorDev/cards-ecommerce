import "server-only";
import { cache } from "react";
import * as core from "@/core/featured";

// Homepage featured strip data for the storefront. Logic lives in src/core/featured.ts.
export const MAX_STRIP_TILES = core.MAX_STRIP_TILES;
export const getFeaturedTiles = cache(core.getFeaturedTiles);
export { getFeaturedProductRefs, getAllFeaturedItems } from "@/core/featured";
