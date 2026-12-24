import { Skeleton } from "@/components/ui/skeleton";

export default function CheckoutLoading() {
  return (
    <div
      role="status"
      className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 max-w-4xl min-h-[75vh]"
      aria-busy="true"
      aria-label="Loading checkout"
    >
      <div className="space-y-2 mb-8">
        <Skeleton className="h-9 w-56 rounded-xl" />
        <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4 rounded-3xl border border-border/50 p-6">
          <Skeleton className="h-6 w-44 rounded-lg" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>

        <div className="lg:col-span-5 space-y-4 rounded-3xl border border-border/50 p-6">
          <Skeleton className="h-6 w-40 rounded-lg" />
          <Skeleton className="h-20 w-full rounded-2xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
