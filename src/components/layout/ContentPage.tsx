import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Markdown } from "@/components/ui/Markdown";
import { getPage } from "@/services/content";
import { formatDate } from "@/utils/format";

/** Renders an admin-editable page (Admin → Content → Pages). */
export async function ContentPage({ slug, children, showUpdated = false }: { slug: string; children?: React.ReactNode; showUpdated?: boolean }) {
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <div>
      <section className="bg-surface">
        <div className="container-x py-10">
          <Breadcrumbs items={[{ label: page.title }]} />
          <h1 className="mt-4 text-3xl font-extrabold sm:text-4xl">{page.title}</h1>
          {page.intro && <p className="mt-2 max-w-2xl text-lg text-ink-700">{page.intro}</p>}
          {showUpdated && <p className="mt-2 text-xs text-ink-500">Last updated {formatDate(page.updatedAt)}</p>}
        </div>
      </section>
      <div className="container-x max-w-3xl py-6">
        <Markdown source={page.body} />
      </div>
      {children}
    </div>
  );
}

export async function pageMetadata(slug: string) {
  const page = await getPage(slug);
  return page ? { title: page.title, description: page.seoDescription || page.intro } : {};
}
