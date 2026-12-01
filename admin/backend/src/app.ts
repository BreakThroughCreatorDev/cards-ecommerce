import "reflect-metadata";
import "./config"; // loads .env first
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ExpressAdapter, type NestExpressApplication } from "@nestjs/platform-express";
import cookieParser from "cookie-parser";
import express from "express";
import { connectDB } from "@/lib/db";
import { ApiExceptionFilter, csrfMiddleware } from "./common/http";
import { AuthModule } from "./modules/auth.module";
import { CatalogModule } from "./modules/catalog.module";
import { ContentModule } from "./modules/content.module";
import { DashboardModule } from "./modules/dashboard.module";
import { FilesModule } from "./modules/files.module";

/**
 * NestJS backend for the admin portal (admin/frontend). Every admin read and write goes through here:
 *   /api/admin/*   admin API (cookie session, see src/lib/auth.ts)
 *   /api/files/*   uploaded files
 * It shares the database models, validation, pricing and catalogue logic with the storefront
 * (the project's src/ folder) so both always agree.
 */
@Module({ imports: [AuthModule, DashboardModule, CatalogModule, ContentModule, FilesModule] })
class AppModule {}

/**
 * Builds the configured Nest app on an Express instance. Used by main.ts (a normal server, locally)
 * and serverless.ts (a Vercel Function).
 */
export async function createApp() {
  await connectDB();
  const server = express();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, new ExpressAdapter(server), {
    logger: ["error", "warn", "log"],
  });
  app.setGlobalPrefix("api");
  app.useBodyParser("json", { limit: "2mb" });
  app.set("trust proxy", 1);
  app.use(cookieParser());
  app.use(csrfMiddleware);
  app.useGlobalFilters(new ApiExceptionFilter());
  app.disable("x-powered-by");
  return { app, server };
}
