// Pairs with Input/Select/Textarea's `error` + `aria-describedby` wiring:
// render this with the same `id` the field passes to `aria-describedby`.
export default function FieldError({ id, children }) {
  if (!children) return null

  return (
    <p id={id} role="alert" className="mt-1.5 text-sm text-error">
      {children}
    </p>
  )
}
