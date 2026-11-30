"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Pencil } from "lucide-react";
import { adminApi } from "@/lib/adminClient";
import { ProductImage } from "@/components/product/ProductImage";
import { formatPrice } from "@/utils/format";
import { ConfirmDelete, Toggle, useToast } from "./ui";
import type { ProductDTO } from "@/types";

export function ProductTable({ products, currency }: { products: ProductDTO[]; currency: string }) {
  const router = useRouter();
  const toast = useToast();
  const [rows, setRows] = useState(products);
  useEffect(() => setRows(products), [products]);

  async function patch(id: string, data: Partial<Pick<ProductDTO, "isFeatured" | "isActive" | "inStock">>) {
    setRows((r) => r.map((p) => (p._id === id ? { ...p, ...data } : p)));
    try {
      await adminApi(`/api/admin/products/${id}`, "PATCH", data);
    } catch (e) {
      toast("error", (e as Error).message);
      router.refresh();
    }
  }

  return (
    <div className="admin-card overflow-x-auto !p-0">
      <table className="w-full min-w-[880px]">
        <thead className="border-b bg-gray-50">
          <tr><th className="th">Product</th><th className="th">Category</th><th className="th">From</th><th className="th">Min qty</th><th className="th">Active</th><th className="th">Featured</th><th className="th">In stock</th><th className="th text-right">Actions</th></tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((p) => (
            <tr key={p._id} className="hover:bg-gray-50">
              <td className="td">
                <Link href={`/admin/products/${p._id}`} className="flex items-center gap-3">
                  <span className="h-10 w-10 shrink-0 overflow-hidden rounded-md"><ProductImage src={p.images[0]} alt="" icon={p.categoryInfo?.icon} color={p.categoryInfo?.color} iconClass="text-xl" /></span>
                  <span><span className="block font-medium text-gray-900 hover:text-navy-700">{p.name}</span><span className="text-xs text-gray-400">{p.sku}</span></span>
                </Link>
              </td>
              <td className="td">{p.categoryInfo?.name ?? "—"}</td>
              <td className="td font-medium">{formatPrice(p.startingPrice ?? 0, currency)}</td>
              <td className="td">{p.pricing.minQuantity}</td>
              <td className="td"><Toggle checked={p.isActive} onChange={(v) => patch(p._id, { isActive: v })} /></td>
              <td className="td"><Toggle checked={p.isFeatured} onChange={(v) => patch(p._id, { isFeatured: v })} /></td>
              <td className="td"><Toggle checked={p.inStock} onChange={(v) => patch(p._id, { inStock: v })} /></td>
              <td className="td">
                <div className="flex justify-end gap-1">
                  <Link href={`/admin/products/${p._id}`} className="rounded-md px-2 py-1 text-navy-700 hover:bg-navy-50" title="Edit"><Pencil className="h-4 w-4" /></Link>
                  <ConfirmDelete
                    label=""
                    onConfirm={async () => {
                      try { await adminApi(`/api/admin/products/${p._id}`, "DELETE"); toast("success", "Product deleted"); setRows((r) => r.filter((x) => x._id !== p._id)); router.refresh(); }
                      catch (e) { toast("error", (e as Error).message); }
                    }}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="p-6 text-sm text-gray-500">No products found.</p>}
    </div>
  );
}
