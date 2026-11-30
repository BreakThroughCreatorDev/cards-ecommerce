"use client";
/* eslint-disable @next/next/no-img-element */
import { useRouter } from "next/navigation";
import { storeLink } from "@/lib/storeUrl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronRight, ExternalLink, Pencil, Plus } from "lucide-react";
import { categorySchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { slugify } from "@/utils/format";
import { Badge, ConfirmDelete, ImageField, Modal, PageHeader, Toggle, useToast } from "./ui";
import type { CategoryDTO } from "@/types";

type Values = z.input<typeof categorySchema>;

function buildRows(cats: CategoryDTO[]) {
  const rows: { cat: CategoryDTO; depth: number; path: string }[] = [];
  const walk = (parent: string | null, depth: number, prefix: string) => {
    cats.filter((c) => c.parent === parent).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name)).forEach((c) => {
      const path = `${prefix}/${c.slug}`;
      rows.push({ cat: c, depth, path });
      walk(c._id, depth + 1, path);
    });
  };
  walk(null, 0, "");
  return rows;
}

export function CategoryManager({ initial }: { initial: CategoryDTO[] }) {
  const router = useRouter();
  const toast = useToast();
  const [editing, setEditing] = useState<CategoryDTO | null>(null);
  const [creatingUnder, setCreatingUnder] = useState<string | null | undefined>(undefined);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const rows = useMemo(() => buildRows(initial), [initial]);

  const hiddenBy = (row: (typeof rows)[number]) => {
    let p = row.cat.parent;
    while (p) { if (collapsed.has(p)) return true; p = initial.find((c) => c._id === p)?.parent ?? null; }
    return false;
  };

  async function remove(c: CategoryDTO) {
    try {
      await adminApi(`/api/admin/categories/${c._id}`, "DELETE");
      toast("success", "Category deleted");
      router.refresh();
    } catch (e) { toast("error", (e as Error).message); }
  }

  const modalOpen = editing !== null || creatingUnder !== undefined;
  return (
    <div>
      <PageHeader
        title="Categories"
        description="Manage categories and subcategories. Products assigned to a subcategory also appear in its parent categories."
        actions={<button className="btn-navy" onClick={() => setCreatingUnder(null)}><Plus className="h-4 w-4" /> Add category</button>}
      />
      <div className="admin-card overflow-x-auto !p-0">
        <table className="w-full min-w-[720px]">
          <thead className="border-b bg-gray-50"><tr><th className="th">Name</th><th className="th">URL</th><th className="th">Products</th><th className="th">Order</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
          <tbody className="divide-y">
            {rows.filter((r) => !hiddenBy(r)).map(({ cat, depth, path }) => {
              const hasKids = initial.some((c) => c.parent === cat._id);
              return (
                <tr key={cat._id} className="hover:bg-gray-50">
                  <td className="td">
                    <div className="flex items-center gap-2" style={{ paddingLeft: depth * 22 }}>
                      {hasKids ? (
                        <button onClick={() => setCollapsed((s) => { const n = new Set(s); if (n.has(cat._id)) n.delete(cat._id); else n.add(cat._id); return n; })} aria-label="Toggle children">
                          <ChevronRight className={`h-4 w-4 text-gray-400 transition ${collapsed.has(cat._id) ? "" : "rotate-90"}`} />
                        </button>
                      ) : <span className="w-4" />}
                      <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-md text-lg" style={{ background: cat.color }}>
                        {cat.image ? <img src={cat.image} alt="" className="h-full w-full object-cover" /> : cat.icon}
                      </span>
                      <span className={depth === 0 ? "font-semibold" : ""}>{cat.name}</span>
                    </div>
                  </td>
                  <td className="td"><a href={storeLink(path)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-navy-700">{path}<ExternalLink className="h-3 w-3" /></a></td>
                  <td className="td">{cat.productCount}</td>
                  <td className="td">{cat.order}</td>
                  <td className="td"><Badge value={cat.isActive ? "active" : "inactive"} /></td>
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      <button className="rounded-md px-2 py-1 text-sm text-navy-700 hover:bg-navy-50" onClick={() => setCreatingUnder(cat._id)} title="Add subcategory"><Plus className="h-4 w-4" /></button>
                      <button className="rounded-md px-2 py-1 text-sm text-navy-700 hover:bg-navy-50" onClick={() => setEditing(cat)} title="Edit"><Pencil className="h-4 w-4" /></button>
                      <ConfirmDelete onConfirm={() => remove(cat)} label="" />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-6 text-sm text-gray-500">No categories yet.</p>}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => { setEditing(null); setCreatingUnder(undefined); }}
        title={editing ? `Edit “${editing.name}”` : creatingUnder ? "Add subcategory" : "Add category"}
      >
        {modalOpen && (
          <CategoryForm
            key={editing?._id ?? `new-${creatingUnder}`}
            all={initial}
            category={editing}
            parent={editing ? editing.parent : creatingUnder ?? null}
            onDone={() => { setEditing(null); setCreatingUnder(undefined); router.refresh(); }}
          />
        )}
      </Modal>
    </div>
  );
}

function CategoryForm({ all, category, parent, onDone }: { all: CategoryDTO[]; category: CategoryDTO | null; parent: string | null; onDone: () => void }) {
  const toast = useToast();
  const parentCat = all.find((c) => c._id === parent);
  const { register, handleSubmit, control, setValue, getValues, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(categorySchema),
    defaultValues: category
      ? { name: category.name, shortName: category.shortName ?? "", tagline: category.tagline ?? "", slug: category.slug, description: category.description ?? "", image: category.image ?? "", icon: category.icon ?? "", color: category.color ?? "#e8f0fe", parent: category.parent, order: category.order, isActive: category.isActive, showInMenu: category.showInMenu ?? true }
      : { name: "", shortName: "", tagline: "", slug: "", description: "", image: "", icon: "", color: parentCat?.color ?? "#e8f0fe", parent, order: all.filter((c) => c.parent === parent).length, isActive: true, showInMenu: true },
  });

  // Parent options exclude the category itself and its descendants.
  const excluded = new Set<string>();
  if (category) {
    const q = [category._id];
    while (q.length) { const id = q.pop()!; excluded.add(id); all.filter((c) => c.parent === id).forEach((c) => q.push(c._id)); }
  }
  const parentOptions = buildRows(all).filter((r) => !excluded.has(r.cat._id));

  async function onSubmit(v: Values) {
    try {
      await adminApi(category ? `/api/admin/categories/${category._id}` : "/api/admin/categories", category ? "PUT" : "POST", v);
      toast("success", category ? "Category updated" : "Category created");
      onDone();
    } catch (e) { toast("error", (e as Error).message); }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="admin-label">Name *</label>
          <input className="admin-input" {...register("name", { onChange: (e) => { if (!category) setValue("slug", slugify(e.target.value)); } })} />
          {errors.name && <p className="field-error">{errors.name.message}</p>}
        </div>
        <div>
          <label className="admin-label">URL slug *</label>
          <input className="admin-input" {...register("slug")} />
          {errors.slug && <p className="field-error">{errors.slug.message}</p>}
        </div>
        <div><label className="admin-label">Menu label</label><input className="admin-input" placeholder="Short name for the menu" {...register("shortName")} /></div>
        <div><label className="admin-label">Tile caption</label><input className="admin-input" placeholder="e.g. Cards, letterheads" {...register("tagline")} /></div>
        <div>
          <label className="admin-label">Parent</label>
          <select className="admin-input" {...register("parent", { setValueAs: (v) => (v ? v : null) })} defaultValue={getValues("parent") ?? ""}>
            <option value="">— Top level —</option>
            {parentOptions.map((r) => <option key={r.cat._id} value={r.cat._id}>{"— ".repeat(r.depth)}{r.cat.name}</option>)}
          </select>
        </div>
        <div><label className="admin-label">Sort order</label><input type="number" className="admin-input" {...register("order")} /></div>
        <div><label className="admin-label">Icon (emoji)</label><input className="admin-input" {...register("icon")} /></div>
        <div>
          <label className="admin-label">Tile colour</label>
          <div className="flex gap-2"><input type="color" className="h-9 w-12 rounded border" {...register("color")} /><input className="admin-input" {...register("color")} /></div>
          {errors.color && <p className="field-error">{errors.color.message}</p>}
        </div>
      </div>
      <div><label className="admin-label">Description</label><textarea rows={3} className="admin-input" {...register("description")} /></div>
      <Controller control={control} name="image" render={({ field }) => <ImageField value={field.value ?? ""} onChange={field.onChange} label="Category image (optional)" />} />
      <div className="flex flex-wrap gap-6">
        <Controller control={control} name="isActive" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Active" />} />
        <Controller control={control} name="showInMenu" render={({ field }) => <Toggle checked={!!field.value} onChange={field.onChange} label="Show in main menu" />} />
      </div>
      <div className="flex justify-end gap-2 border-t pt-4">
        <button disabled={isSubmitting} className="btn-navy">{isSubmitting ? "Saving…" : "Save category"}</button>
      </div>
    </form>
  );
}
