import { PageHeaderSkeleton, RowsSkeleton } from "@/components/app/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />
      {/* The filter bar: five controls in a row, then the count. */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <Skeleton className="h-9 min-w-56 flex-1" />
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-9 w-44" />
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-9 w-40" />
        </div>
        <Skeleton className="h-4 w-32" />
      </div>
      <RowsSkeleton rows={8} />
    </div>
  );
}
