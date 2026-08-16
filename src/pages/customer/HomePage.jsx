import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { FiCalendar, FiCheckCircle, FiMapPin, FiSearch } from 'react-icons/fi'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import StadiumCard from '../../components/booking/StadiumCard'
import { fetchStadiums } from '../../lib/stadiums'

const HOW_IT_WORKS_STEPS = [
  {
    icon: FiSearch,
    title: 'Find a stadium',
    description: 'Browse pitches by name, location, or type to find one that fits your game.',
  },
  {
    icon: FiCalendar,
    title: 'Check availability',
    description: "Open a stadium's page to see its details and move on to its available dates and times.",
  },
  {
    icon: FiCheckCircle,
    title: 'Book and play',
    description: 'Confirm your booking and show up ready to play — no paperwork, no phone calls.',
  },
]

// Featured stadiums shown on the homepage are just the first few results
// from the same stadium source the listing page uses — no separate
// "featured" concept exists in the data model yet.
const FEATURED_COUNT = 3

// Landing page: explains what Sahan Salax is and drives customers toward
// stadium discovery. Stadium browsing itself (with search/filters) lives on
// StadiumListingPage at /stadiums.
export default function HomePage() {
  const navigate = useNavigate()
  const [stadiums, setStadiums] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success

  const loadFeatured = useCallback(() => {
    setStatus('loading')
    fetchStadiums()
      .then((data) => {
        setStadiums(data.slice(0, FEATURED_COUNT))
        setStatus('success')
      })
      .catch(() => {
        setStatus('error')
      })
  }, [])

  useEffect(() => {
    loadFeatured()
  }, [loadFeatured])

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-primary-800">
        <PitchPattern />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-28">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold text-white sm:text-5xl">
              Book a football stadium in minutes
            </h1>
            <p className="mt-4 text-lg text-primary-100">
              Sahan Salax connects players with football pitches — from small salax to full
              11-a-side stadiums. Find a pitch near you, see when it&apos;s free, and book it
              online.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to="/stadiums"
                className={`${buttonBaseClass} ${buttonSizes.lg} bg-white text-primary-800 hover:bg-primary-50 active:bg-primary-100`}
              >
                <FiSearch className="h-4 w-4" aria-hidden="true" />
                Browse stadiums
              </Link>
              <a
                href="#how-it-works"
                className={`${buttonBaseClass} ${buttonSizes.lg} border border-white/40 text-white hover:bg-white/10`}
              >
                How it works
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2>How booking works</h2>
          <p className="mt-2 text-muted">Three simple steps from finding a pitch to kickoff.</p>
        </div>

        <ol className="mt-10 grid gap-6 sm:grid-cols-3">
          {HOW_IT_WORKS_STEPS.map((step, index) => {
            const Icon = step.icon
            return (
              <li
                key={step.title}
                className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-6 text-center"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Step {index + 1}
                </span>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="text-sm text-muted">{step.description}</p>
              </li>
            )
          })}
        </ol>
      </section>

      {/* Featured stadiums */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2>Featured stadiums</h2>
            <p className="mt-2 text-muted">A few pitches available to book right now.</p>
          </div>
          <Link
            to="/stadiums"
            className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
          >
            View all stadiums
          </Link>
        </div>

        <div className="mt-8">
          {status === 'loading' && <LoadingState label="Loading stadiums…" />}

          {status === 'error' && (
            <ErrorState
              message="We couldn't load featured stadiums right now. Please try again."
              onRetry={loadFeatured}
            />
          )}

          {status === 'success' && stadiums.length === 0 && (
            <EmptyState
              icon={FiMapPin}
              title="No stadiums available yet"
              message="Check back soon — stadium owners are getting set up."
            />
          )}

          {status === 'success' && stadiums.length > 0 && (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {stadiums.map((stadium) => (
                <StadiumCard
                  key={stadium.id}
                  name={stadium.name}
                  type={stadium.stadium_type}
                  capacity={stadium.capacity}
                  location={stadium.location}
                  imageUrl={stadium.images?.[0]}
                  onSelect={() => navigate(`/stadiums/${stadium.id}`)}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  )
}

// Decorative pitch-line pattern for the hero background. Pure inline SVG —
// no external/stock imagery — so the hero stays visually "stadium-oriented"
// without implying real photography of a real venue.
function PitchPattern() {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
      viewBox="0 0 800 400"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect x="20" y="20" width="760" height="360" fill="none" stroke="white" strokeWidth="2" />
      <line x1="400" y1="20" x2="400" y2="380" stroke="white" strokeWidth="2" />
      <circle cx="400" cy="200" r="60" fill="none" stroke="white" strokeWidth="2" />
      <circle cx="400" cy="200" r="3" fill="white" />
      <rect x="20" y="130" width="70" height="140" fill="none" stroke="white" strokeWidth="2" />
      <rect x="710" y="130" width="70" height="140" fill="none" stroke="white" strokeWidth="2" />
    </svg>
  )
}
