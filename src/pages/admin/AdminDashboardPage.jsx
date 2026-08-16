import { useCallback, useEffect, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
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
import { fetchOwnersForAdmin, setOwnerApprovalStatus } from '../../lib/admins'

// `value: null` means "no filter" (every owner regardless of status).
const FILTERS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: null, label: 'All' },
]

const STATUS_BADGE_VARIANT = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
}

// Owner-approval queue: list owners (filterable by approval_status) and
// approve/reject each one. This page is purely the UI — the actual
// enforcement is server-side (owners_update_admin RLS +
// owners_prevent_self_approval_change_trg in supabase/schema.sql), which is
// what really stops a non-admin from doing this even if they somehow reach
// this screen.
export default function AdminDashboardPage() {
  const [filter, setFilter] = useState('pending')
  const [owners, setOwners] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success
  const [actioningId, setActioningId] = useState(null)

  const loadOwners = useCallback(() => {
    setStatus('loading')
    fetchOwnersForAdmin(filter)
      .then((data) => {
        setOwners(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [filter])

  useEffect(() => {
    loadOwners()
  }, [loadOwners])

  const handleDecision = async (ownerId, approvalStatus) => {
    setActioningId(ownerId)
    try {
      await setOwnerApprovalStatus(ownerId, approvalStatus)
      loadOwners()
    } catch {
      // Leave the list as-is; the row's buttons are still there to retry.
    } finally {
      setActioningId(null)
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6">
        <h1>Owner Approvals</h1>
        <p className="mt-1 text-muted">Review stadium-owner sign-ups and approve or reject each one.</p>
      </header>

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter owners by status">
        {FILTERS.map((item) => (
          <button
            key={item.label}
            type="button"
            role="tab"
            aria-selected={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === item.value
                ? 'border-primary-600 bg-primary-50 text-primary-700'
                : 'border-border bg-surface text-muted hover:text-foreground'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {status === 'loading' && <LoadingState label="Loading owners…" />}

      {status === 'error' && (
        <ErrorState message="We couldn't load owners right now. Please try again." onRetry={loadOwners} />
      )}

      {status === 'success' && owners.length === 0 && (
        <EmptyState title="No owners here" message="No owner accounts match this filter." />
      )}

      {status === 'success' && owners.length > 0 && (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Name</TableHeaderCell>
              <TableHeaderCell>Username</TableHeaderCell>
              <TableHeaderCell>Phone</TableHeaderCell>
              <TableHeaderCell>Email</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Actions</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {owners.map((owner) => (
              <TableRow key={owner.id}>
                <TableCell>{owner.full_name || '—'}</TableCell>
                <TableCell>{owner.username}</TableCell>
                <TableCell>{owner.phone || '—'}</TableCell>
                <TableCell>{owner.email || '—'}</TableCell>
                <TableCell>
                  <Badge variant={STATUS_BADGE_VARIANT[owner.approval_status] || 'neutral'}>
                    {owner.approval_status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={owner.approval_status === 'approved'}
                      loading={actioningId === owner.id}
                      onClick={() => handleDecision(owner.id, 'approved')}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={owner.approval_status === 'rejected'}
                      loading={actioningId === owner.id}
                      onClick={() => handleDecision(owner.id, 'rejected')}
                    >
                      Reject
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
