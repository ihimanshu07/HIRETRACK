import { PrismaAdapter } from "@auth/prisma-adapter";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "@/auth.config";
import { verifyAgainstDummyHash, verifyPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { signInSchema } from "@/lib/validations/auth";

/**
 * The full auth configuration: the shared edge-safe half plus everything that
 * needs the database or Node-only code.
 *
 * Sessions are JWTs because the credentials provider cannot issue database
 * sessions. The Prisma adapter is still used, so Google sign-ins persist
 * `User` and `Account` rows and link to an existing account by email.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,

  adapter: PrismaAdapter(prisma),

  providers: [
    ...authConfig.providers,

    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },

      /**
       * Returning `null` is the only signal sent back to the client: which of
       * "no such account", "wrong password" or "Google-only account" it was is
       * never disclosed, because that would let anyone enumerate accounts.
       */
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, email: true, name: true, image: true, passwordHash: true },
        });

        // No account, or an account that has only ever used Google. Still do
        // the bcrypt work so the response time gives nothing away.
        if (!user?.passwordHash) {
          await verifyAgainstDummyHash(password);
          return null;
        }

        if (!(await verifyPassword(password, user.passwordHash))) {
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
});
