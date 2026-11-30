// The admin is a separate app, so links to shop pages need the storefront's address.
export const STORE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

/** Absolute storefront URL for a shop path such as "/product/business-cards". */
export const storeLink = (path: string) => `${STORE_URL}${path.startsWith("/") ? path : `/${path}`}`;
