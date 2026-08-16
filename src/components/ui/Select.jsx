import { forwardRef } from 'react'
import { FiChevronDown } from 'react-icons/fi'

const Select = forwardRef(function Select(
  { id, error, describedBy, className = '', children, ...props },
  ref,
) {
  return (
    <div className="relative">
      <select
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full appearance-none rounded-md border bg-surface px-3 py-2 pr-9 text-sm text-foreground shadow-sm transition-colors disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-muted ${
          error ? 'border-error' : 'border-border'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      <FiChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
    </div>
  )
})

export default Select
