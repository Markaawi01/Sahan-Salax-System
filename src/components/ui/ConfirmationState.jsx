import { FiCheckCircle } from 'react-icons/fi'

// Generic "this succeeded" state — e.g. hosting a confirmation message
// after a form submission. Not wired to any specific booking-confirmation
// business logic.
export default function ConfirmationState({ title = 'Success', message, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <FiCheckCircle className="h-12 w-12 text-success" aria-hidden="true" />
      <p className="text-lg font-semibold text-foreground">{title}</p>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
