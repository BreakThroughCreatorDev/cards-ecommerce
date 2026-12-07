import { Controller, Get, Module, Query, UseGuards } from "@nestjs/common";
import { getDashboardStats } from "@/core/stats";
import { escapeRegex } from "@/utils/format";
import { Customer, Order } from "@/models";
import { AdminGuard, plain } from "../common/http";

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
    const filter = q
      ? { $or: ["name", "email", "phone", "company"].map((f) => ({ [f]: new RegExp(escapeRegex(q.slice(0, 80)), "i") })) }
      : {};
    const limit = Math.min(Math.max(Math.floor(Number(limitRaw)) || 20, 1), 100);
    const total = await Customer.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(Math.floor(Number(pageRaw)) || 1, 1), pages);
    const customers = await Customer.find(filter)
      .sort({ lastOrderAt: -1, createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<{ _id: unknown }[]>();
    // Each customer's orders (newest first), for order numbers and total spent.
    const orders = await Order.find({ customer: { $in: customers.map((c) => c._id) } })
      .select("customer orderNumber total currency status createdAt")
      .sort({ createdAt: -1 })
      .lean<{ customer: unknown; orderNumber: string; total: number; currency: string; status: string; createdAt: Date }[]>();
    const items = customers.map((c) => {
      const mine = orders.filter((o) => String(o.customer) === String(c._id));
      return {
        ...c,
        orders: mine.map(({ orderNumber, total, currency, status, createdAt }) => ({ orderNumber, total, currency, status, createdAt })),
        totalSpent: mine.reduce((s, o) => s + (o.total || 0), 0),
      };
    });
    return { items: plain(items), total, page, pages, limit };
  }
}

@Module({ controllers: [DashboardController, CustomersController] })
export class DashboardModule {}
