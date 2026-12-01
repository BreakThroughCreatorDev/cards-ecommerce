import "server-only";
import { cache } from "react";
import * as core from "@/core/catalog";

// Storefront catalogue access: the shared logic in src/core/catalog.ts plus React's per-request cache.
export const getAllCategories = cache(core.getAllCategories);
export const getCategoryTree = cache(async () => core.buildTree(await getAllCategories(true)));
export const getProductBySlug = cache(core.getProductBySlug);
export const getProductNames = cache(core.getProductNames);
export {
  buildTree,
  descendantIds,
  resolveCategoryBySlugs,
  computeCategoryPath,
  listProducts,
  getRelatedProducts,
  deriveProductFields,
  refreshProductPathsUnder,
  getCategoryOptions,
  type SortKey,
  type ProductQuery,
} from "@/core/catalog";
