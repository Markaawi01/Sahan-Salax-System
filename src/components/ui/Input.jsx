import { forwardRef } from 'react'

// `error` accepts a boolean/message and only controls styling + aria-invalid.
// Pass the visible error message via a sibling <FieldError id={`${id}-error`}>
// and point `describedBy` at that same id for the aria-describedby link.
const Input = forwardRef(function Input(
  { id, error, describedBy, className = '', ...props },
  ref,
) {
  return (
    <input
      id={id}
      ref={ref}
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      className={`w-full rounded-md border px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-neutral-400 disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-muted ${
        error ? 'border-error' : 'border-border'
      } ${className}`}
      {...props}
    />
  )
})

export default Input
