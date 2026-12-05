import type { DefaultSession } from "next-auth";

/**
 * The default session user has no `id`. Every ownership check in the app is
 * `where: { userId: session.user.id }`, so the id is added to the type here
 * and populated by the `jwt`/`session` callbacks in auth.config.ts.
 */
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
    } & DefaultSession["user"];
  }
}

/**
 * The augmentation has to name `@auth/core/jwt`, not `next-auth/jwt`: the
 * latter only re-exports the interface, and TypeScript cannot merge into a
 * re-export.
 */
declare module "@auth/core/jwt" {
  interface JWT {
    id?: string;
  }
}
