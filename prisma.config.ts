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
const urlVar = process.env.DIRECT_URL ? "DIRECT_URL" : "DATABASE_URL";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Only migration and introspection commands need a connection string, and
  // `env()` throws on a missing variable. Omitting the block lets `prisma
  // generate` run during `npm install` on hosts that inject environment
  // variables at build time only.
  ...(process.env[urlVar] ? { datasource: { url: env(urlVar) } } : {}),
});
