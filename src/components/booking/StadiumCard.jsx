import { FiMapPin, FiUsers } from 'react-icons/fi'
import Badge from '../ui/Badge'
import AvailabilityStatus from './AvailabilityStatus'
import { formatStadiumPrice } from '../../lib/stadiums'

// Presentational stadium summary card for discovery/listing pages.
// `price` is optional (an owner may not have set one) — the price line is
// simply omitted rather than showing "null"/"$NaN". No currency is defined
// anywhere in the product yet, see formatStadiumPrice.
export default function StadiumCard({
  name,
  type,
  capacity,
  location,
  price,
  imageUrl,
  availability = 'available',
  onSelect,
}) {
  const formattedPrice = formatStadiumPrice(price)
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm transition-shadow hover:shadow-md">
      <div className="aspect-video w-full bg-neutral-100">
        {imageUrl ? (
          <img src={imageUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted">
            No image
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-semibold text-foreground">{name}</h3>
          <AvailabilityStatus status={availability} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {type && <Badge variant="primary">{type}</Badge>}
          {capacity && (
            <span className="inline-flex items-center gap-1 text-sm text-muted">
              <FiUsers className="h-4 w-4" aria-hidden="true" />
              {capacity} players
            </span>
          )}
        </div>

        {location && (
          <span className="inline-flex items-center gap-1 text-sm text-muted">
            <FiMapPin className="h-4 w-4" aria-hidden="true" />
            {location}
          </span>
        )}

        {formattedPrice && (
          <span className="text-sm font-semibold text-foreground">Price: {formattedPrice}</span>
        )}

        <button
          type="button"
          onClick={onSelect}
          className="mt-auto inline-flex items-center justify-center rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-primary-700 active:bg-primary-800"
        >
          View details
        </button>
      </div>
    </article>
  )
}
