import { z } from "zod";

/**
 * Trim and lower-case before validating, so " Demo@Example.com " and
 * "demo@example.com" are the same account. The transform has to run first:
 * validating an untrimmed string would reject input the user meant correctly.
 */
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

/**
 * bcrypt only hashes the first 72 bytes of its input and silently ignores the
 * rest, so anything longer is rejected rather than quietly truncated.
 */
const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use at most 72 characters");

export const signUpSchema = z
  .object({
    name: z.string().trim().min(1, "Enter your name").max(80, "Use at most 80 characters"),
    email,
    password,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const signInSchema = z.object({
  email,
  // Deliberately not the full policy: an existing password that predates a
  // rule change must still be able to sign in.
  password: z.string().min(1, "Enter your password"),
});

export type SignUpInput = z.input<typeof signUpSchema>;
export type SignInInput = z.input<typeof signInSchema>;
