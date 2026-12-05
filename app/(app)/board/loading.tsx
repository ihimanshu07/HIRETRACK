import { PageHeaderSkeleton } from "@/components/app/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />

      {/* Six columns, scrolling sideways, as the board itself does. */}
      <div className="-mx-1 flex gap-4 overflow-x-auto px-1 pb-2">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex w-72 shrink-0 flex-col gap-3">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
