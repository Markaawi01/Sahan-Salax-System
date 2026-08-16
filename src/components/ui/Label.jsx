export default function Label({ htmlFor, required = false, className = '', children, ...props }) {
  return (
    <label
      htmlFor={htmlFor}
      className={`mb-1.5 block text-sm font-medium text-foreground ${className}`}
      {...props}
    >
      {children}
      {required && (
        <span className="text-error" aria-hidden="true">
          {' '}
          *
        </span>
      )}
    </label>
  )
}
