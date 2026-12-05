import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";
import { env } from "@/lib/env";

/**
 * Prisma client singleton.
 *
 * Next.js hot-reloads server modules in development, which would otherwise
 * open a fresh connection pool on every edit until Postgres refuses new
 * connections. Caching the client on `globalThis` keeps exactly one pool.
 *
 * Prisma 7 talks to Postgres through a driver adapter (`pg`), so the pool is
 * the node-postgres pool and the connection string is passed in code rather
 * than read from the schema.
 */
const createPrismaClient = () =>
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

type PrismaClientSingleton = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
