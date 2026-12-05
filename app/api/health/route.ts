import { NextResponse } from "next/server";

import { prisma } from "@/lib/db";

/**
 * Liveness probe. Also the end-to-end check that the environment contract,
 * the Prisma driver adapter and the database are all wired up correctly.
 *
 * Returns no schema or connection detail: an unauthenticated endpoint should
 * never describe the inside of the system.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      { status: "ok", database: "up" },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[health] database check failed", error);

    return NextResponse.json(
      { status: "error", database: "down" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }
}
