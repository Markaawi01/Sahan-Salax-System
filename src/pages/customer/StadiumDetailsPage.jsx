import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FiCalendar, FiMapPin, FiUsers } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import { fetchStadiumById, formatStadiumPrice } from '../../lib/stadiums'

// Booking flow step 2-3: Select Stadium -> View Stadium Details.
// Shows everything the `stadiums` table records for this stadium and hands
// off to the availability/booking flow — date & time-slot selection itself
// happens on the next page (/stadiums/:stadiumId/book), out of scope here.
export default function StadiumDetailsPage() {
  const { stadiumId } = useParams()
  const [stadium, setStadium] = useState(null)
  const [status, setStatus] = useState('loading') // loading | error | success
  const [activeImage, setActiveImage] = useState(0)

  const loadStadium = useCallback(() => {
    setStatus('loading')
    fetchStadiumById(stadiumId)
      .then((data) => {
        setStadium(data)
        setActiveImage(0)
        setStatus('success')
      })
      .catch(() => {
        setStatus('error')
      })
  }, [stadiumId])

  useEffect(() => {
    loadStadium()
  }, [loadStadium])

  if (status === 'loading') {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="Loading stadium…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState
          message="We couldn't load this stadium right now. Please try again."
          onRetry={loadStadium}
        />
      </section>
    )
  }

  if (!stadium) {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          title="Stadium not found"
          message="This stadium may have been removed or the link is incorrect."
          action={
            <Link
              to="/stadiums"
              className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
            >
              Back to all stadiums
            </Link>
          }
        />
      </section>
    )
  }

  const images = stadium.images ?? []
  const mainImage = images[activeImage]
  const formattedPrice = formatStadiumPrice(stadium.price)

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to="/stadiums" className="hover:text-foreground">
          All stadiums
        </Link>
      </nav>

      {/* Gallery */}
      <div className="mb-6">
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-neutral-100">
          {mainImage ? (
            <img
              src={mainImage}
              alt={`${stadium.name} photo ${activeImage + 1}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted">
              <FiUsers className="h-10 w-10 text-neutral-300" aria-hidden="true" />
              <span className="text-sm">No photos yet</span>
            </div>
          )}
        </div>

        {images.length > 1 && (
          <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
            {images.map((image, index) => (
              <button
                key={image}
                type="button"
                onClick={() => setActiveImage(index)}
                aria-label={`Show photo ${index + 1} of ${stadium.name}`}
                aria-pressed={index === activeImage}
                className={`h-16 w-24 flex-shrink-0 overflow-hidden rounded-md border-2 transition-colors ${
                  index === activeImage ? 'border-primary-600' : 'border-transparent'
                }`}
              >
                <img src={image} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h1>{stadium.name}</h1>
            <div className="flex flex-wrap items-center gap-2">
              {stadium.stadium_number && (
                <Badge variant="neutral">Pitch {stadium.stadium_number}</Badge>
              )}
              {stadium.accepting_bookings === false && (
                <Badge variant="warning">Not accepting bookings</Badge>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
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

          <div className="mt-3 flex flex-wrap gap-2">
            {stadium.stadium_type && <Badge variant="primary">{stadium.stadium_type}</Badge>}
          </div>

          {formattedPrice && (
            <p className="mt-3 text-lg font-semibold text-foreground">Price: {formattedPrice}</p>
          )}

          {stadium.description && (
            <div className="mt-6">
              <h2 className="text-lg font-semibold text-foreground">About this stadium</h2>
              <p className="mt-2 text-foreground">{stadium.description}</p>
            </div>
          )}
        </div>

        {/* Next step: hand off to availability/booking (out of scope here) */}
        <aside className="self-start rounded-xl border border-border bg-surface p-5">
          <h2 className="text-base font-semibold text-foreground">Ready to play?</h2>
          {stadium.accepting_bookings === false ? (
            <>
              <p className="mt-1 text-sm text-muted">
                {stadium.name} isn't currently accepting bookings.
              </p>
              <button
                type="button"
                disabled
                className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.outline} mt-4 w-full`}
              >
                <FiCalendar className="h-4 w-4" aria-hidden="true" />
                Bookings paused
              </button>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-muted">
                Check available dates and time slots for {stadium.name}.
              </p>
              <Link
                to={`/stadiums/${stadium.id}/book`}
                className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.primary} mt-4 w-full`}
              >
                <FiCalendar className="h-4 w-4" aria-hidden="true" />
                Check availability
              </Link>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
