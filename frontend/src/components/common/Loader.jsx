export function Spinner({ className = 'w-5 h-5' }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`}
      aria-hidden="true"
    />
  )
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center py-24" role="status">
      <div className="flex flex-col items-center gap-3 text-violet-600">
        <Spinner className="w-10 h-10 border-[3px]" />
        <p className="text-sm font-semibold text-slate-500">{label}</p>
      </div>
    </div>
  )
}
