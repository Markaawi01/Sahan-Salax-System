const VARIANTS = {
  neutral: 'bg-neutral-100 text-neutral-700 border-neutral-200',
  primary: 'bg-primary-50 text-primary-700 border-primary-200',
  secondary: 'bg-secondary-50 text-secondary-700 border-secondary-200',
  success: 'bg-success-soft text-success-text border-success-border',
  warning: 'bg-warning-soft text-warning-text border-warning-border',
  error: 'bg-error-soft text-error-text border-error-border',
  info: 'bg-info-soft text-info-text border-info-border',
}

export default function Badge({ variant = 'neutral', className = '', children, ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  )
}
