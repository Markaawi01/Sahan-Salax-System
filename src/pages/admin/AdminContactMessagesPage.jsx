import { useCallback, useEffect, useState } from 'react'
import { FiMail } from 'react-icons/fi'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Table, {
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/ui/Table'
import { fetchAllContactMessages } from '../../lib/admins'

const SUBMITTED_LABEL = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

function formatSubmittedAt(isoTimestamp) {
  if (!isoTimestamp) return '—'
  return SUBMITTED_LABEL.format(new Date(isoTimestamp))
}

// Admin-only read view of "Contact Us" submissions (contact_messages). Relies
// on the contact_messages_select_admin RLS policy (see supabase/schema.sql)
// to actually restrict what fetchAllContactMessages() returns; this page is
// purely the display layer, same shape as AdminReportsPage.
export default function AdminContactMessagesPage() {
  const [messages, setMessages] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success

  const load = useCallback(() => {
    setStatus('loading')
    fetchAllContactMessages()
      .then((data) => {
        setMessages(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  if (status === 'loading') {
    return (
      <section className="mx-auto max-w-6xl px-6 py-8">
        <LoadingState label="Loading contact messages…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-6xl px-6 py-8">
        <ErrorState
          message="We couldn't load contact messages right now. Please try again."
          onRetry={load}
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6">
        <h1>Contact Messages</h1>
        <p className="mt-1 text-muted">Messages submitted through the public Contact page.</p>
      </header>

      {messages.length === 0 ? (
        <EmptyState
          icon={FiMail}
          title="No messages yet"
          message="Submissions from the Contact page will show up here."
        />
      ) : (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Name</TableHeaderCell>
              <TableHeaderCell>Email</TableHeaderCell>
              <TableHeaderCell>Message</TableHeaderCell>
              <TableHeaderCell>Submitted</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {messages.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell className="font-medium text-foreground">{entry.name}</TableCell>
                <TableCell>{entry.email}</TableCell>
                <TableCell className="max-w-md whitespace-pre-wrap">{entry.message}</TableCell>
                <TableCell>{formatSubmittedAt(entry.created_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
