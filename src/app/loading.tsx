export default function Loading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading page…</span>
      <div className="animate-pulse space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-64 max-w-full rounded bg-border" />
          <div className="h-4 w-[28rem] max-w-full rounded bg-border" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-24 rounded-xl border border-border bg-card p-4">
              <div className="h-3 w-20 rounded bg-border" />
              <div className="mt-3 h-6 w-12 rounded bg-border" />
            </div>
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-border bg-card p-5">
          <div className="h-4 w-40 rounded bg-border" />
          <div className="h-3 w-full rounded bg-border" />
          <div className="h-3 w-5/6 rounded bg-border" />
          <div className="h-3 w-2/3 rounded bg-border" />
        </div>
      </div>
    </div>
  );
}
