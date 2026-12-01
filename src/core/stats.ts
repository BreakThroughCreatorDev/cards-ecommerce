// Framework-neutral stats logic, shared by the storefront (src/services/stats.ts adds React's
// request cache on top) and the NestJS admin backend (admin/backend).
import { connectDB } from "@/lib/db";
import { Category, Customer, Enquiry, Order, PageView, Product, UploadedFile } from "@/models";

export function dayKey(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export async function getDashboardStats() {
  await connectDB();
  const days: string[] = [];
  for (let i = 13; i >= 0; i--) days.push(dayKey(new Date(Date.now() - i * 86400000)));

  const [
    products,
    activeProducts,
    featured,
    rootCategories,
    subCategories,
    customers,
    designs,
    newDesigns,
    enquiries,
    openEnquiries,
    ordersPlaced,
    viewsByDay,
    topPages,
    recentEnquiries,
    recentDesigns,
  ] = await Promise.all([
    Product.countDocuments(),
    Product.countDocuments({ isActive: true }),
    Product.countDocuments({ isFeatured: true }),
    Category.countDocuments({ parent: null }),
    Category.countDocuments({ parent: { $ne: null } }),
    Customer.countDocuments(),
    UploadedFile.countDocuments({ kind: "design" }),
    UploadedFile.countDocuments({ kind: "design", status: "new" }),
    Enquiry.countDocuments(),
    Enquiry.countDocuments({ status: { $in: ["new", "in_progress"] } }),
    Order.countDocuments(),
    PageView.aggregate([
      { $match: { day: { $in: days } } },
      { $group: { _id: "$day", views: { $sum: "$views" } } },
    ]),
    PageView.aggregate([
      { $match: { day: { $in: days.slice(-7) } } },
      { $group: { _id: "$path", views: { $sum: "$views" } } },
      { $sort: { views: -1 } },
      { $limit: 6 },
    ]),
    Enquiry.find().sort({ createdAt: -1 }).limit(5).select("name type status createdAt productInterest").lean(),
    UploadedFile.find({ kind: "design" }).sort({ createdAt: -1 }).limit(5).select("originalName productName createdAt status storedName").lean(),
  ]);

  const viewsMap = new Map(viewsByDay.map((v: { _id: string; views: number }) => [v._id, v.views]));
  const traffic = days.map((d) => ({ day: d, views: viewsMap.get(d) ?? 0 }));
  const last7 = traffic.slice(-7).reduce((s, d) => s + d.views, 0);
  const prev7 = traffic.slice(0, 7).reduce((s, d) => s + d.views, 0);

  return JSON.parse(
    JSON.stringify({
      products,
      activeProducts,
      featured,
      rootCategories,
      subCategories,
      customers,
      designs,
      newDesigns,
      enquiries,
      openEnquiries,
      ordersPlaced,
      traffic,
      viewsLast7: last7,
      viewsPrev7: prev7,
      topPages,
      recentEnquiries,
      recentDesigns,
    })
  );
}
