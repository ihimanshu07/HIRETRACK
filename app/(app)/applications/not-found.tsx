import Link from "next/link";

import { Button } from "@/components/ui/button";

/**
 * Shown when an application id does not exist *or* belongs to someone else —
 * deliberately the same page for both, so the response cannot be used to work
 * out which ids are real.
 */
export default function ApplicationNotFound() {
  return (
    <div className="flex max-w-prose flex-col items-start gap-4 rounded-lg border border-dashed px-6 py-12">
      <h1 className="text-xl font-semibold tracking-tight">Application not found</h1>
      <p className="text-sm text-muted-foreground">
        This application does not exist, or it is not one of yours. If you deleted it, that is
        expected.
      </p>
      <Button asChild variant="outline">
        <Link href="/applications">Back to all applications</Link>
      </Button>
    </div>
  );
}
