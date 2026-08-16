import { FiInbox } from 'react-icons/fi'

export default function EmptyState({
  icon: Icon = FiInbox,
  title = 'Nothing here yet',
  message,
  action,
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
      <Icon className="h-10 w-10 text-neutral-300" aria-hidden="true" />
      <p className="font-medium text-foreground">{title}</p>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
