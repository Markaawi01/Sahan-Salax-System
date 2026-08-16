import { Link } from 'react-router'
import { FiCalendar, FiShield, FiUsers } from 'react-icons/fi'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'

// Static "About" content: what Sahan Salax is and what it offers each user
// type. No data fetching — matches HomePage's hero-plus-sections shape but
// stays purely informational (no live stadium data pulled in here).
const OFFERINGS = [
  {
    icon: FiUsers,
    title: 'For players and customers',
    description:
      'Browse stadiums by name, location, or type, see real availability for the pitch size you need — from a small salax to a full 11-a-side stadium — and book a time slot in a few clicks.',
  },
  {
    icon: FiCalendar,
    title: 'For stadium owners',
    description:
      'Manage one stadium or several from a single dashboard: publish your own operating hours and available time slots per stadium, and track every booking as it comes in.',
  },
  {
    icon: FiShield,
    title: 'Trustworthy by design',
    description:
      'Every stadium owner account is reviewed and approved by an admin before it can publish a stadium, so the pitches customers browse and book are real and accountable.',
  },
]

export default function AboutPage() {
  return (
    <>
      <section className="bg-primary-800">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-2xl">
            <h1 className="text-4xl font-bold text-white sm:text-5xl">About Sahan Salax</h1>
            <p className="mt-4 text-lg text-primary-100">
              Sahan Salax is an online football stadium and pitch booking platform. We connect
              players with football pitches, and give stadium owners the tools to manage their
              stadiums, schedules, and bookings in one place.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2>What we offer</h2>
          <p className="mt-2 text-muted">Built for players and for the owners who host them.</p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {OFFERINGS.map((offering) => {
            const Icon = offering.icon
            return (
              <div
                key={offering.title}
                className="flex flex-col items-center gap-3 rounded-xl border border-border bg-surface p-6 text-center"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold text-foreground">{offering.title}</h3>
                <p className="text-sm text-muted">{offering.description}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-border bg-surface p-8 text-center sm:p-10">
          <h2>Ready to find a pitch?</h2>
          <p className="mt-2 text-muted">
            Browse available stadiums near you and book a time slot in minutes.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link
              to="/stadiums"
              className={`${buttonBaseClass} ${buttonSizes.lg} ${buttonVariants.primary}`}
            >
              Browse stadiums
            </Link>
            <Link
              to="/contact"
              className={`${buttonBaseClass} ${buttonSizes.lg} ${buttonVariants.outline}`}
            >
              Contact us
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
