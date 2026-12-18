// Framework-neutral stats logic, shared by the storefront (src/services/stats.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { and, count, desc, eq, inArray, isNotNull, isNull, sql, sum, type SQL } from "drizzle-orm";
import { db, serialize, toDTOs } from "@/lib/db";
import { categories, customers, enquiries, orders, pageViews, products, uploadedFiles } from "@/db/schema";

export function dayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

/** Number of rows in a table, optionally filtered. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const countOf = async (table: any, where?: SQL) =>
  (await db.select({ n: count() }).from(table).where(where))[0].n;

export async function getDashboardStats() {
  const days: string[] = [];
  for (let i = 13; i >= 0; i--) days.push(dayKey(new Date(Date.now() - i * 86400000)));
  const views = sql<number>`${sum(pageViews.views)}::int`;

  const [
    productCount,
    activeProducts,
    featured,
    rootCategories,
    subCategories,
    customerCount,
    designs,
    newDesigns,
    enquiryCount,
    openEnquiries,
    ordersPlaced,
    viewsByDay,
    topPages,
    recentEnquiries,
    recentDesigns,
  ] = await Promise.all([
    countOf(products),
    countOf(products, eq(products.isActive, true)),
    countOf(products, eq(products.isFeatured, true)),
    countOf(categories, isNull(categories.parent)),
    countOf(categories, isNotNull(categories.parent)),
    countOf(customers),
    countOf(uploadedFiles, eq(uploadedFiles.kind, "design")),
    countOf(uploadedFiles, and(eq(uploadedFiles.kind, "design"), eq(uploadedFiles.status, "new"))),
    countOf(enquiries),
    countOf(enquiries, inArray(enquiries.status, ["new", "in_progress"])),
    countOf(orders),
    db.select({ day: pageViews.day, views }).from(pageViews).where(inArray(pageViews.day, days)).groupBy(pageViews.day),
    db
      .select({ _id: pageViews.path, views })
      .from(pageViews)
      .where(inArray(pageViews.day, days.slice(-7)))
      .groupBy(pageViews.path)
      .orderBy(desc(views))
      .limit(6),
    db
      .select({
        id: enquiries.id,
        name: enquiries.name,
        type: enquiries.type,
        status: enquiries.status,
        createdAt: enquiries.createdAt,
        productInterest: enquiries.productInterest,
      })
      .from(enquiries)
      .orderBy(desc(enquiries.createdAt))
      .limit(5),
    db
      .select({
        id: uploadedFiles.id,
        originalName: uploadedFiles.originalName,
        productName: uploadedFiles.productName,
        createdAt: uploadedFiles.createdAt,
        status: uploadedFiles.status,
        storedName: uploadedFiles.storedName,
      })
      .from(uploadedFiles)
      .where(eq(uploadedFiles.kind, "design"))
      .orderBy(desc(uploadedFiles.createdAt))
      .limit(5),
  ]);

  const viewsMap = new Map(viewsByDay.map((v) => [v.day, v.views]));
  const traffic = days.map((d) => ({ day: d, views: viewsMap.get(d) ?? 0 }));
  const last7 = traffic.slice(-7).reduce((s, d) => s + d.views, 0);
  const prev7 = traffic.slice(0, 7).reduce((s, d) => s + d.views, 0);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return serialize<any>({
    products: productCount,
    activeProducts,
    featured,
    rootCategories,
    subCategories,
    customers: customerCount,
    designs,
    newDesigns,
    enquiries: enquiryCount,
    openEnquiries,
    ordersPlaced,
    traffic,
    viewsLast7: last7,
    viewsPrev7: prev7,
    topPages,
    recentEnquiries: toDTOs(recentEnquiries),
    recentDesigns: toDTOs(recentDesigns),
  });
}
