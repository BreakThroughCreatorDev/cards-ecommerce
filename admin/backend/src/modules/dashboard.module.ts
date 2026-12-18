import { Controller, Get, Module, Query, UseGuards } from "@nestjs/common";
import { getDashboardStats } from "@/core/stats";
import { count, desc, ilike, inArray, or, sql } from "drizzle-orm";
import { db, likeContains, toDTOs } from "@/lib/db";
import { customers, orders } from "@/db/schema";
import { AdminGuard } from "../common/http";

@Controller("admin/dashboard")
@UseGuards(AdminGuard)
export class DashboardController {
  /** Counts, 14-day traffic, top pages and recent activity. */
  @Get()
  stats() {
    return getDashboardStats();
  }
}

@Controller("admin/customers")
@UseGuards(AdminGuard)
export class CustomersController {
  @Get()
  /** ?q (search), ?page (from 1), ?limit (rows per page, 1–100, default 20). */
  async list(@Query("q") q?: string, @Query("page") pageRaw?: string, @Query("limit") limitRaw?: string) {
    const pattern = q ? likeContains(q.slice(0, 80)) : null;
    const filter = pattern
      ? or(ilike(customers.name, pattern), ilike(customers.email, pattern), ilike(customers.phone, pattern), ilike(customers.company, pattern))
      : undefined;
    const limit = Math.min(Math.max(Math.floor(Number(limitRaw)) || 20, 1), 100);
    const [{ total }] = await db.select({ total: count() }).from(customers).where(filter);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(Math.floor(Number(pageRaw)) || 1, 1), pages);
    const rows = await db
      .select()
      .from(customers)
      .where(filter)
      .orderBy(sql`${customers.lastOrderAt} desc nulls last`, desc(customers.createdAt), desc(customers.id))
      .offset((page - 1) * limit)
      .limit(limit);
    // Each customer's orders (newest first), for order numbers and total spent.
    const theirOrders = rows.length
      ? await db
          .select({
            customer: orders.customer,
            orderNumber: orders.orderNumber,
            total: orders.total,
            currency: orders.currency,
            status: orders.status,
            createdAt: orders.createdAt,
          })
          .from(orders)
          .where(inArray(orders.customer, rows.map((c) => c.id)))
          .orderBy(desc(orders.createdAt))
      : [];
    const items = toDTOs<Record<string, unknown>[]>(rows).map((c) => {
      const mine = theirOrders.filter((o) => o.customer === c._id);
      return {
        ...c,
        orders: mine.map(({ orderNumber, total, currency, status, createdAt }) => ({ orderNumber, total, currency, status, createdAt })),
        totalSpent: mine.reduce((s, o) => s + (o.total || 0), 0),
      };
    });
    return { items: JSON.parse(JSON.stringify(items)), total, page, pages, limit };
  }
}

@Module({ controllers: [DashboardController, CustomersController] })
export class DashboardModule {}
