import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { FiSearch } from 'react-icons/fi'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import StadiumCard from '../../components/booking/StadiumCard'
import { fetchStadiums } from '../../lib/stadiums'

// Booking flow step 1: Discover Stadiums.
// Browsable list/grid of every stadium, with lightweight filters that map
// directly onto real columns on the `stadiums` table (name/location search,
// stadium type). No price filter — pricing rules aren't defined yet.
export default function StadiumListingPage() {
  const navigate = useNavigate()
  const [stadiums, setStadiums] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  const loadStadiums = useCallback(() => {
    setStatus('loading')
    fetchStadiums()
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

  const stadiumTypes = useMemo(() => {
    const types = new Set(stadiums.map((stadium) => stadium.stadium_type).filter(Boolean))
    return Array.from(types).sort()
  }, [stadiums])

  const filteredStadiums = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()

    return stadiums.filter((stadium) => {
      const matchesTerm =
        !term ||
        stadium.name?.toLowerCase().includes(term) ||
        stadium.location?.toLowerCase().includes(term)
      const matchesType = typeFilter === 'all' || stadium.stadium_type === typeFilter
      return matchesTerm && matchesType
    })
  }, [stadiums, searchTerm, typeFilter])

  return (
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1>Find a stadium</h1>
        <p className="mt-1 text-muted">
          Browse pitches by name, location, or type, then view details to check availability.
        </p>
      </header>

      <form
        role="search"
        aria-label="Filter stadiums"
        className="mb-8 grid gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[2fr_1fr] sm:items-end"
        onSubmit={(event) => event.preventDefault()}
      >
        <div>
          <Label htmlFor="stadium-search">Search by name or location</Label>
          <div className="relative">
            <FiSearch
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="stadium-search"
              type="search"
              placeholder="e.g. Hargeisa or Bagaax Stadium"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <div>
          <Label htmlFor="stadium-type-filter">Stadium type</Label>
          <Select
            id="stadium-type-filter"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
          >
            <option value="all">All types</option>
            {stadiumTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
        </div>
      </form>

      {status === 'loading' && <LoadingState label="Loading stadiums…" />}

      {status === 'error' && (
        <ErrorState
          message="We couldn't load stadiums right now. Please try again."
          onRetry={loadStadiums}
        />
      )}

      {status === 'success' && filteredStadiums.length === 0 && (
        <EmptyState
          title={stadiums.length === 0 ? 'No stadiums available yet' : 'No stadiums match your search'}
          message={
            stadiums.length === 0
              ? 'Check back soon — stadium owners are getting set up.'
              : 'Try a different search term or stadium type.'
          }
        />
      )}

      {status === 'success' && filteredStadiums.length > 0 && (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredStadiums.map((stadium) => (
            <StadiumCard
              key={stadium.id}
              name={stadium.name}
              type={stadium.stadium_type}
              capacity={stadium.capacity}
              location={stadium.location}
              price={stadium.price}
              imageUrl={stadium.images?.[0]}
              onSelect={() => navigate(`/stadiums/${stadium.id}`)}
            />
          ))}
        </div>
      )}
    </section>
  )
}
