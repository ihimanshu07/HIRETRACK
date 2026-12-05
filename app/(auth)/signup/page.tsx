import type { Metadata } from "next";

import { GoogleAuthSection } from "@/components/auth/google-auth-section";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create an account",
};

export default function SignupPage() {
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <h1 className="display text-[2rem]">Create your account</h1>
        <p className="text-sm text-muted-foreground">
          Then add your first application and the board starts filling up.
        </p>
      </div>

      <SignupForm />

      <GoogleAuthSection />
    </div>
  );
}
