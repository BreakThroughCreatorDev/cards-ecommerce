import { Controller, Get, Module, Query, UseGuards } from "@nestjs/common";
import { getDashboardStats } from "@/core/stats";
import { escapeRegex } from "@/utils/format";
import { Customer } from "@/models";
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
  async list(@Query("q") q?: string) {
    const filter = q
      ? { $or: ["name", "email", "phone", "company"].map((f) => ({ [f]: new RegExp(escapeRegex(q.slice(0, 80)), "i") })) }
      : {};
    const [items, total] = await Promise.all([
      Customer.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      Customer.countDocuments(filter),
    ]);
    return { items: plain(items), total };
  }
}

@Module({ controllers: [DashboardController, CustomersController] })
export class DashboardModule {}
