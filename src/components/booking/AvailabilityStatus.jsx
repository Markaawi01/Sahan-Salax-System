// Presentational availability indicator for a stadium/day. The exact rules
// for when a stadium counts as "limited" vs "unavailable" are business
// logic that isn't defined yet — this component only renders whatever
// status it's given.
const STATUS_CONFIG = {
  available: {
    label: 'Available',
    dot: 'bg-success',
    classes: 'bg-success-soft text-success-text border-success-border',
  },
  limited: {
    label: 'Limited availability',
    dot: 'bg-warning',
    classes: 'bg-warning-soft text-warning-text border-warning-border',
  },
  unavailable: {
    label: 'Unavailable',
    dot: 'bg-error',
    classes: 'bg-error-soft text-error-text border-error-border',
  },
  closed: {
    label: 'Closed',
    dot: 'bg-neutral-400',
    classes: 'bg-neutral-100 text-muted border-neutral-200',
  },
}

export default function AvailabilityStatus({ status = 'available', label, className = '' }) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.available

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${config.classes} ${className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} aria-hidden="true" />
      {label ?? config.label}
    </span>
  )
}
