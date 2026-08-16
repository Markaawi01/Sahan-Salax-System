import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { FiClock, FiEdit2, FiMapPin, FiPause, FiPlay, FiPlus, FiUsers } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import Button, { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { fetchCurrentOwner } from '../../lib/owners'
import { fetchStadiumsByOwner, setStadiumAcceptingBookings } from '../../lib/stadiums'

// An owner may have one stadium or several — this list must support
// managing each stadium independently (do not assume 1 owner = 1 stadium).
export default function ManageStadiumsPage() {
  const [stadiums, setStadiums] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success
  const [togglingId, setTogglingId] = useState(null)
  const [toggleError, setToggleError] = useState(null)

  const loadStadiums = useCallback(() => {
    setStatus('loading')
    fetchCurrentOwner()
      .then((owner) => {
        if (!owner) throw new Error('Not signed in as a stadium owner.')
        return fetchStadiumsByOwner(owner.id)
      })
      .then((data) => {
        setStadiums(data)
        setStatus('success')
      })
      .catch(() => {
        setStatus('error')
      })
  }, [])

  useEffect(() => {
    loadStadiums()
  }, [loadStadiums])

  // Pauses/resumes new bookings for one stadium (e.g. for repairs/rebuilding)
  // without touching its schedule. Existing confirmed bookings are never
  // affected — this only blocks new ones (see setStadiumAcceptingBookings,
  // src/lib/stadiums.js).
  const handleToggleAccepting = async (stadium) => {
    setToggleError(null)
    setTogglingId(stadium.id)
    try {
      const updated = await setStadiumAcceptingBookings(stadium.id, !stadium.accepting_bookings)
      setStadiums((current) => current.map((item) => (item.id === stadium.id ? updated : item)))
    } catch (error) {
      setToggleError(error.message || 'Could not update this stadium. Please try again.')
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <section className="mx-auto max-w-5xl px-6 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>My Stadiums</h1>
          <p className="mt-1 text-muted">Manage each of your stadiums independently.</p>
        </div>
        <Link
          to="/owner/stadiums/new"
          className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.primary}`}
        >
          <FiPlus className="h-4 w-4" aria-hidden="true" />
          Add Stadium
        </Link>
      </header>

      {status === 'loading' && <LoadingState label="Loading your stadiums…" />}

      {status === 'error' && (
        <ErrorState
          message="We couldn't load your stadiums right now. Please try again."
          onRetry={loadStadiums}
        />
      )}

      {status === 'success' && stadiums.length === 0 && (
        <EmptyState
          title="You haven't added a stadium yet"
          message="Add your first stadium to start managing its schedule and bookings."
          action={
            <Link
              to="/owner/stadiums/new"
              className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.primary}`}
            >
              <FiPlus className="h-4 w-4" aria-hidden="true" />
              Add Stadium
            </Link>
          }
        />
      )}

      {toggleError && (
        <p role="alert" className="mb-4 text-sm text-error">
          {toggleError}
        </p>
      )}

      {status === 'success' && stadiums.length > 0 && (
        <ul className="flex flex-col gap-4">
          {stadiums.map((stadium) => (
            <li
              key={stadium.id}
              className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">{stadium.name}</h3>
                  {stadium.stadium_number && (
                    <Badge variant="neutral">Pitch {stadium.stadium_number}</Badge>
                  )}
                  {stadium.stadium_type && <Badge variant="primary">{stadium.stadium_type}</Badge>}
                  {stadium.accepting_bookings === false && (
                    <Badge variant="warning">Bookings paused</Badge>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
                  {stadium.location && (
                    <span className="inline-flex items-center gap-1.5">
                      <FiMapPin className="h-4 w-4" aria-hidden="true" />
                      {stadium.location}
                    </span>
                  )}
                  {stadium.capacity && (
                    <span className="inline-flex items-center gap-1.5">
                      <FiUsers className="h-4 w-4" aria-hidden="true" />
                      {stadium.capacity} players
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-shrink-0 flex-wrap gap-2">
                <Link
                  to={`/owner/stadiums/${stadium.id}/schedule`}
                  className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
                >
                  <FiClock className="h-4 w-4" aria-hidden="true" />
                  Schedule
                </Link>
                <Link
                  to={`/owner/stadiums/${stadium.id}/edit`}
                  className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
                >
                  <FiEdit2 className="h-4 w-4" aria-hidden="true" />
                  Edit
                </Link>
                <Button
                  type="button"
                  size="sm"
                  variant={stadium.accepting_bookings === false ? 'primary' : 'outline'}
                  loading={togglingId === stadium.id}
                  onClick={() => handleToggleAccepting(stadium)}
                >
                  {stadium.accepting_bookings === false ? (
                    <>
                      <FiPlay className="h-4 w-4" aria-hidden="true" />
                      Resume bookings
                    </>
                  ) : (
                    <>
                      <FiPause className="h-4 w-4" aria-hidden="true" />
                      Pause bookings
                    </>
                  )}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
