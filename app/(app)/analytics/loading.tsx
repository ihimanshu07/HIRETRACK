import { PageHeaderSkeleton, PanelsSkeleton } from "@/components/app/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton withAction={false} />

      {/* The headline tiles, then the charts. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 w-full" />
        ))}
      </div>

      <PanelsSkeleton panels={2} height="h-72" />
    </div>
  );
}
