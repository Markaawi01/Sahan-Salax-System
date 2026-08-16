// Semantic <table> wrapped in a horizontal-scroll container so wide tables
// (e.g. booking lists) stay usable on mobile instead of overflowing the page.
export default function Table({ className = '', children }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className={`w-full min-w-[32rem] divide-y divide-border text-sm ${className}`}>
        {children}
      </table>
    </div>
  )
}

export function TableHead({ children }) {
  return (
    <thead className="bg-neutral-50 text-left text-xs font-semibold uppercase tracking-wide text-muted">
      {children}
    </thead>
  )
}

export function TableBody({ children }) {
  return <tbody className="divide-y divide-border bg-surface">{children}</tbody>
}

export function TableRow({ className = '', children }) {
  return <tr className={`hover:bg-neutral-50 ${className}`}>{children}</tr>
}

export function TableHeaderCell({ className = '', children }) {
  return (
    <th scope="col" className={`px-4 py-3 ${className}`}>
      {children}
    </th>
  )
}

export function TableCell({ className = '', children }) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>
}
