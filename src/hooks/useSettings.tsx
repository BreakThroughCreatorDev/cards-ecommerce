"use client";
import { createContext, useContext } from "react";
import { formatPrice } from "@/utils/format";
import type { SiteSettingsDTO } from "@/types";

const SettingsContext = createContext<SiteSettingsDTO | null>(null);

export function SettingsProvider({ value, children }: { value: SiteSettingsDTO; children: React.ReactNode }) {
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Site settings (currency, shipping, tax...) available to any client component. */
export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}

export function useMoney() {
  const { currency } = useSettings();
  return (n: number) => formatPrice(n, currency);
}
