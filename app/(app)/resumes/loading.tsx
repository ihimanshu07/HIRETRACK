import { PageHeaderSkeleton, RowsSkeleton } from "@/components/app/page-skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeaderSkeleton />
      <RowsSkeleton rows={4} />
    </div>
  );
}
