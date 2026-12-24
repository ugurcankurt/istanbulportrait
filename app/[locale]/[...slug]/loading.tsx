import { Skeleton } from "@/components/ui/skeleton";

export default function SlugPageLoading() {
  return (
    <div
      role="status"
      className="min-h-[80vh]"
      aria-busy="true"
      aria-label="Loading page content"
    >
      {/* Hero Skeleton */}
      <div className="relative h-[42vh] sm:h-[50vh] w-full bg-muted/40 overflow-hidden">
        <div className="container mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-8 sm:pb-12 gap-3">
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="h-10 sm:h-12 w-3/4 max-w-2xl rounded-xl" />
          <Skeleton className="h-5 w-2/3 max-w-xl rounded-lg" />
        </div>
      </div>

      {/* Main Content + Sidebar Skeleton */}
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-8 w-56 rounded-lg" />
            <div className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-4/5" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <Skeleton className="h-44 w-full rounded-2xl" />
              <Skeleton className="h-44 w-full rounded-2xl" />
            </div>
          </div>

          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-3xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
