"use client";
import { useRouter } from "next/navigation";
import { storeLink } from "@/lib/storeUrl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ExternalLink } from "lucide-react";
import { pageSchema } from "@/lib/validation";
import { adminApi } from "@/lib/adminClient";
import { Markdown } from "@/components/ui/Markdown";
import { useToast } from "./ui";

type Values = z.input<typeof pageSchema>;
interface PageData extends Values { slug: string }

export function PageEditor({ pages }: { pages: PageData[] }) {
  const [slug, setSlug] = useState(pages[0]?.slug);
  const page = pages.find((p) => p.slug === slug);
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {pages.map((p) => (
          <button key={p.slug} onClick={() => setSlug(p.slug)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${p.slug === slug ? "bg-navy-700 text-white" : "border bg-white"}`}>{p.title}</button>
        ))}
      </div>
      {page && <Editor key={page.slug} page={page} />}
    </div>
  );
}

function Editor({ page }: { page: PageData }) {
  const router = useRouter();
  const toast = useToast();
  const [preview, setPreview] = useState(false);
  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(pageSchema), defaultValues: page });
  async function onSubmit(v: Values) {
    try { await adminApi(`/api/admin/pages/${page.slug}`, "PUT", v); toast("success", "Page saved"); router.refresh(); }
    catch (e) { toast("error", (e as Error).message); }
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="admin-card space-y-4">
      <div className="flex items-center justify-between">
        <a href={storeLink(`/${page.slug}`)} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-sm text-navy-700 hover:underline">View page <ExternalLink className="h-3.5 w-3.5" /></a>
        <button type="button" onClick={() => setPreview((p) => !p)} className="text-sm font-medium text-navy-700 hover:underline">{preview ? "Edit" : "Preview"}</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="admin-label">Title</label><input className="admin-input" {...register("title")} />{errors.title && <p className="field-error">{errors.title.message}</p>}</div>
        <div><label className="admin-label">SEO description</label><input className="admin-input" {...register("seoDescription")} /></div>
      </div>
      <div><label className="admin-label">Intro</label><input className="admin-input" {...register("intro")} /></div>
      <div>
        <label className="admin-label">Content</label>
        {preview ? (
          <div className="min-h-[300px] rounded-md border p-4"><Markdown source={watch("body") ?? ""} /></div>
        ) : (
          <textarea rows={18} className="admin-input font-mono text-xs" {...register("body")} />
        )}
        <p className="mt-1 text-xs text-gray-500">Formatting: <code>## Heading</code>, <code>### Sub-heading</code>, <code>- bullet</code>, <code>1. numbered</code>, <code>**bold**</code>, <code>[link](/contact)</code>. Leave a blank line between paragraphs.</p>
      </div>
      <div className="flex justify-end"><button disabled={isSubmitting} className="btn-navy !py-2">{isSubmitting ? "Saving…" : "Save page"}</button></div>
    </form>
  );
}
