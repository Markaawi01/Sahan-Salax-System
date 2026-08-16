import { forwardRef } from 'react'

const Textarea = forwardRef(function Textarea(
  { id, error, describedBy, rows = 4, className = '', ...props },
  ref,
) {
  return (
    <textarea
      id={id}
      ref={ref}
      rows={rows}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      className={`w-full rounded-md border px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-neutral-400 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-muted ${
        error ? 'border-error' : 'border-border'
      } ${className}`}
      {...props}
    />
  )
})

export default Textarea
