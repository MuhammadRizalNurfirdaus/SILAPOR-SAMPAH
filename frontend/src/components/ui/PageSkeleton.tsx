export function PageSkeleton({ label = 'Memuat halaman…', compact = false }: { label?: string; compact?: boolean }) {
  return (
    <div role="status" aria-busy={true} className="min-w-0 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 space-y-5">
      <span className="sr-only">{label}</span>
      <div aria-hidden={true} className="space-y-5 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-2/3 max-w-sm rounded bg-gray-200" />
          <div className="h-4 w-1/2 max-w-md rounded bg-gray-200" />
        </div>
        {!compact && (
          <div className="grid grid-cols-1 gap-3 border-y border-gray-200 py-4 sm:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div key={item} className="h-11 rounded bg-gray-200" />
            ))}
          </div>
        )}
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => (
            <div key={item} className="rounded-lg bg-surface border border-gray-200 p-4 space-y-2.5">
              <div className="h-5 w-1/2 rounded bg-gray-200" />
              <div className="h-4 w-3/4 rounded bg-gray-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
