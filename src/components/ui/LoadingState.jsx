export default function LoadingState({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16">
      <span
        className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-primary-600"
        aria-hidden="true"
      />
      <span className="text-sm text-muted">{label}</span>
    </div>
  )
}
