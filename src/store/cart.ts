"use client";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { CartItem } from "@/types";

interface CartState {
  items: CartItem[];
  hydrated: boolean;
  add: (item: Omit<CartItem, "id">) => string;
  update: (id: string, patch: Partial<Omit<CartItem, "id">>) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** Replace prices with server-authoritative values (after /api/cart/quote). */
  syncPrices: (prices: { id: string; unitPrice: number; total: number }[]) => void;
}

const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      hydrated: false,
      add: (item) => {
        const id = newId();
        set((s) => ({ items: [...s.items, { ...item, id }] }));
        return id;
      },
      update: (id, patch) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      clear: () => set({ items: [] }),
      syncPrices: (prices) =>
        set((s) => ({
          items: s.items.map((i) => {
            const p = prices.find((x) => x.id === i.id);
            return p ? { ...i, unitPrice: p.unitPrice, total: p.total } : i;
          }),
        })),
    }),
    {
      name: "cart-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ items: s.items }),
    }
  )
);

// Mark the saved cart as loaded. Done after the store exists: localStorage is read synchronously
// while the store is being created, before `useCart` is assigned, so a callback inside persist()
// could not reach it and the cart stayed on its loading spinner.
if (typeof window !== "undefined") {
  const markHydrated = () => useCart.setState({ hydrated: true });
  if (useCart.persist.hasHydrated()) markHydrated();
  else useCart.persist.onFinishHydration(markHydrated);
}

export const cartCount = (items: CartItem[]) => items.length;
export const cartSubtotal = (items: CartItem[]) => items.reduce((s, i) => s + i.total, 0);
