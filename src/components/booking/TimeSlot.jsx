// A single bookable time slot button. Purely presentational — status/
// selection is controlled entirely by the caller, so this can be reused
// once real availability data and booking-type rules exist.
const STATE_CLASSES = {
  available:
    'border-border bg-surface text-foreground hover:border-primary-400 hover:bg-primary-50',
  selected: 'border-primary-600 bg-primary-600 text-white hover:bg-primary-700',
  booked: 'border-border bg-neutral-100 text-muted line-through',
  unavailable: 'border-border bg-neutral-50 text-neutral-300',
}

const DISABLED_STATE_LABEL = {
  booked: 'Booked',
  unavailable: 'Unavailable',
}

export default function TimeSlot({ label, status = 'available', selected = false, onSelect }) {
  const disabled = status === 'booked' || status === 'unavailable'
  const visualState = status === 'available' && selected ? 'selected' : status

  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={visualState === 'selected'}
      aria-label={disabled ? `${label}, ${DISABLED_STATE_LABEL[status]}` : label}
      onClick={onSelect}
      className={`rounded-md border px-2 py-2 text-center text-sm font-medium transition-colors disabled:cursor-not-allowed ${STATE_CLASSES[visualState]}`}
    >
      {label}
    </button>
  )
}
