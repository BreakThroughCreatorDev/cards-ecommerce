import "server-only";
import { cache } from "react";
import { loadSettings } from "@/core/settings";
export { availablePaymentMethods } from "@/core/settings";

// Site settings for the storefront, cached per request. Logic lives in src/core/settings.ts.
export const getSettings = cache(loadSettings);
