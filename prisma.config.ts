import "dotenv/config";
import { defineConfig, env } from "prisma/config";

/**
 * Prisma CLI configuration (Prisma 7+).
 *
 * The CLI needs a *direct* connection: migrations run DDL and a transaction
 * pooler (Neon's `-pooler` host, PgBouncer) cannot be trusted with that.
 * The app itself uses the pooled `DATABASE_URL` — see lib/db.ts.
 *
 * `DIRECT_URL` is optional: with a single-endpoint database (local Postgres,
 * Prisma Postgres) leave it unset and the CLI uses `DATABASE_URL`.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: env(process.env.DIRECT_URL ? "DIRECT_URL" : "DATABASE_URL"),
  },
});
