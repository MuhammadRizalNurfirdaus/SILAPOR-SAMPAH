export default function Loading() {
  return (
    <div role="status" aria-busy={true} className="min-w-0 space-y-5">
      <span className="sr-only">Memuat halaman Kabid…</span>
      <div aria-hidden={true} className="space-y-5 motion-safe:animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-2/3 max-w-sm rounded bg-gray-200" />
          <div className="h-4 w-1/2 max-w-md rounded bg-gray-200" />
        </div>
        <div className="grid grid-cols-1 gap-3 border-y border-gray-200 py-4 sm:grid-cols-3">
          {[0, 1, 2].map(item => <div key={item} className="h-11 rounded bg-gray-200" />)}
        </div>
        <div className="grid gap-3 md:gap-0 md:divide-y md:divide-gray-200">
          {[0, 1, 2, 3, 4].map(item => (
            <div key={item} className="space-y-3 rounded-lg bg-surface p-4 md:flex md:items-center md:gap-6 md:space-y-0 md:rounded-none">
              <div className="h-5 w-1/2 rounded bg-gray-200 md:w-1/4" />
              <div className="h-4 w-2/3 rounded bg-gray-200 md:flex-1" />
              <div className="h-6 w-24 rounded bg-gray-200" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
