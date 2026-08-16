import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import FieldError from '../../components/ui/FieldError'
import Card, { CardBody, CardFooter, CardHeader } from '../../components/ui/Card'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import Button, { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import { fetchCurrentOwner } from '../../lib/owners'
import { createStadium, fetchStadiumById, updateStadium } from '../../lib/stadiums'

// Pitch sizes we support today. Keep in sync with any future backend
// enum/check-constraint on stadium_type.
const STADIUM_TYPE_OPTIONS = [4, 5, 6, 7, 8, 9, 10, 11].map((n) => `${n}-a-side`)

// How many separate stadiums an owner can add in one "Add Stadium" session.
// Bounded to a sensible dropdown range rather than free text; an owner with
// more than this can simply add more later via "Add Stadium" again.
const STADIUM_COUNT_OPTIONS = [1, 2, 3, 4, 5, 6]

// Player capacity is always 2x the "N-a-side" number (e.g. 7-a-side => 14
// players: 7 per team x 2 teams). Returns '' when the type isn't one of the
// known options (e.g. not yet selected) so the capacity field stays blank
// instead of showing a stale/incorrect number.
function capacityForStadiumType(stadiumType) {
  const match = /^(\d+)-a-side$/.exec(stadiumType ?? '')
  return match ? Number(match[1]) * 2 : ''
}

const NEW_STADIUM_DEFAULTS = {
  name: '',
  stadium_number: '',
  stadium_type: '',
  capacity: '',
  location: '',
  price: '',
  description: '',
  images: '',
}

// Create/edit a single stadium: name, number, type, capacity, location,
// price, description, images.
//
// Editing an existing stadium is a plain single-record form (unchanged
// shape). Adding a new stadium is a two-phase flow instead:
//   1. Owner picks how many stadiums/pitches they have on the property.
//   2. A wizard steps them through "Stadium 1 Information", "Stadium 2
//      Information", … one at a time. Each step calls `createStadium`
//      immediately on submit (its own row, right away) rather than batching
//      everything until the very end — see `onSubmit` below.
export default function StadiumFormPage() {
  const { stadiumId } = useParams()
  const navigate = useNavigate()
  const isNew = !stadiumId

  const [ownerId, setOwnerId] = useState(null)
  const [status, setStatus] = useState(isNew ? 'ready' : 'loading') // loading | ready | error
  const [submitError, setSubmitError] = useState(null)

  // Wizard-only state (isNew flow). `stadiumCount` stays null until the
  // owner confirms how many stadiums they're adding; while it's null we
  // show the count-picker screen instead of the form. `currentIndex` is the
  // 1-based position of the stadium currently being entered within this
  // batch.
  const [stadiumCount, setStadiumCount] = useState(null)
  const [countInput, setCountInput] = useState('1')
  const [currentIndex, setCurrentIndex] = useState(1)

  const isWizard = isNew && stadiumCount !== null

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    defaultValues: NEW_STADIUM_DEFAULTS,
  })

  // Capacity is view-only and derived from the selected stadium type — the
  // owner never types into it, and it can never drift out of sync with
  // stadium_type since it's recomputed any time that field changes.
  const stadiumType = watch('stadium_type')
  useEffect(() => {
    setValue('capacity', capacityForStadiumType(stadiumType), { shouldValidate: true })
  }, [stadiumType, setValue])

  useEffect(() => {
    let cancelled = false

    fetchCurrentOwner()
      .then((owner) => {
        if (cancelled) return
        if (!owner) throw new Error('Not signed in as a stadium owner.')
        setOwnerId(owner.id)

        if (isNew) {
          setStatus('ready')
          return
        }

        return fetchStadiumById(stadiumId).then((stadium) => {
          if (cancelled) return
          if (!stadium) throw new Error('Stadium not found.')
          reset({
            name: stadium.name ?? '',
            stadium_number: stadium.stadium_number ?? '',
            stadium_type: stadium.stadium_type ?? '',
            capacity: stadium.capacity ?? '',
            location: stadium.location ?? '',
            price: stadium.price ?? '',
            description: stadium.description ?? '',
            images: (stadium.images ?? []).join('\n'),
          })
          setStatus('ready')
        })
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [isNew, stadiumId, reset])

  const onSubmit = async (data) => {
    setSubmitError(null)
    try {
      const payload = {
        name: data.name.trim(),
        // In the wizard, stadium_number isn't a free-text field the owner
        // fills in — it's this stadium's 1-based position among the batch
        // being added in this session (Stadium 1, Stadium 2, …), which also
        // matches how ManageStadiumsPage already displays it ("Pitch N").
        // Editing an existing stadium keeps the original free-text value.
        stadium_number: isWizard ? String(currentIndex) : data.stadium_number.trim() || null,
        stadium_type: data.stadium_type || null,
        capacity: data.capacity === '' ? null : Number(data.capacity),
        location: data.location.trim() || null,
        price: data.price === '' ? null : Number(data.price),
        description: data.description.trim() || null,
        images: data.images
          .split('\n')
          .map((url) => url.trim())
          .filter(Boolean),
      }

      if (isNew) {
        await createStadium(ownerId, payload)
        if (isWizard && currentIndex < stadiumCount) {
          setCurrentIndex((index) => index + 1)
          reset(NEW_STADIUM_DEFAULTS)
          return
        }
      } else {
        await updateStadium(stadiumId, payload)
      }
      navigate('/owner/stadiums')
    } catch (error) {
      setSubmitError(error.message || 'Could not save this stadium. Please try again.')
    }
  }

  if (status === 'loading') {
    return (
      <section className="mx-auto max-w-2xl px-6 py-8">
        <LoadingState label="Loading stadium…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-2xl px-6 py-8">
        <ErrorState message="We couldn't load this stadium. Please try again." />
      </section>
    )
  }

  // Phase 1 of the new-stadium flow: ask how many stadiums to add before
  // showing any stadium fields.
  if (isNew && stadiumCount === null) {
    return (
      <section className="mx-auto max-w-2xl px-6 py-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
          <Link to="/owner/stadiums" className="hover:text-foreground">
            &lsaquo; My Stadiums
          </Link>
        </nav>

        <h1>Add Stadium</h1>
        <p className="mt-2 text-muted">
          How many separate stadiums/pitches do you have on this property? You'll enter each
          one's details one at a time.
        </p>

        <Card className="mt-6">
          <CardHeader>
            <h3 className="text-base font-semibold text-foreground">Number of stadiums</h3>
          </CardHeader>
          <CardBody>
            <Label htmlFor="stadiumCount">Stadiums to add</Label>
            <Select
              id="stadiumCount"
              value={countInput}
              onChange={(event) => setCountInput(event.target.value)}
            >
              {STADIUM_COUNT_OPTIONS.map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </Select>
          </CardBody>
          <CardFooter className="flex flex-wrap gap-3">
            <Button type="button" onClick={() => setStadiumCount(Number(countInput))}>
              Continue
            </Button>
            <Link
              to="/owner/stadiums"
              className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.outline}`}
            >
              Cancel
            </Link>
          </CardFooter>
        </Card>
      </section>
    )
  }

  const isLastWizardStep = isWizard && currentIndex === stadiumCount
  const submitLabel = !isNew
    ? 'Save Changes'
    : isWizard && !isLastWizardStep
      ? `Save & Continue to Stadium ${currentIndex + 1}`
      : 'Add Stadium'

  return (
    <section className="mx-auto max-w-2xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to="/owner/stadiums" className="hover:text-foreground">
          &lsaquo; My Stadiums
        </Link>
      </nav>

      <h1>{isWizard ? `Stadium ${currentIndex} of ${stadiumCount} Information` : isNew ? 'Add Stadium' : 'Edit Stadium'}</h1>
      <p className="mt-2 text-muted">
        {isWizard
          ? `Enter details for stadium ${currentIndex} of ${stadiumCount}. You can configure its schedule afterwards.`
          : isNew
            ? 'Enter your stadium details. You can configure its schedule afterwards.'
            : 'Update your stadium details.'}
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-foreground">
                {isWizard ? `Stadium ${currentIndex} Information` : 'Stadium details'}
              </h3>
              {isWizard && (
                <span className="text-sm text-muted">
                  Stadium {currentIndex} of {stadiumCount}
                </span>
              )}
            </div>
            {isWizard && (
              <div
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
                role="progressbar"
                aria-valuenow={currentIndex}
                aria-valuemin={1}
                aria-valuemax={stadiumCount}
                aria-label="Stadium wizard progress"
              >
                <div
                  className="h-full rounded-full bg-primary-600 transition-all"
                  style={{ width: `${(currentIndex / stadiumCount) * 100}%` }}
                />
              </div>
            )}
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div>
              <Label htmlFor="name" required>
                Stadium name
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="e.g. Bagaax Stadium"
                error={!!errors.name}
                describedBy={errors.name ? 'name-error' : undefined}
                {...register('name', { required: true })}
              />
              <FieldError id="name-error">
                {errors.name ? 'Stadium name is required' : null}
              </FieldError>
            </div>

            <div className={isWizard ? '' : 'grid gap-4 sm:grid-cols-2'}>
              {!isWizard && (
                <div>
                  <Label htmlFor="stadium_number">Stadium number</Label>
                  <Input
                    id="stadium_number"
                    type="text"
                    placeholder="e.g. 1"
                    {...register('stadium_number')}
                  />
                </div>
              )}

              <div>
                <Label htmlFor="stadium_type" required>
                  Stadium type
                </Label>
                <Select
                  id="stadium_type"
                  error={!!errors.stadium_type}
                  describedBy={errors.stadium_type ? 'stadium_type-error' : undefined}
                  {...register('stadium_type', { required: true })}
                >
                  <option value="">Select a stadium type…</option>
                  {STADIUM_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
                <FieldError id="stadium_type-error">
                  {errors.stadium_type ? 'Stadium type is required' : null}
                </FieldError>
              </div>
            </div>

            <div>
              <Label htmlFor="capacity">Player capacity</Label>
              <Input
                id="capacity"
                type="number"
                readOnly
                placeholder="Select a stadium type first"
                className="cursor-not-allowed bg-neutral-100 text-muted"
                {...register('capacity')}
              />
              <p className="mt-1.5 text-sm text-muted">
                Set automatically from the stadium type (per side × 2).
              </p>
            </div>

            <div>
              <Label htmlFor="location">Location</Label>
              <Input
                id="location"
                type="text"
                placeholder="e.g. Hargeisa, Somaliland"
                {...register('location')}
              />
            </div>

            <div>
              <Label htmlFor="price">Price ($)</Label>
              <Input
                id="price"
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 15.00"
                error={!!errors.price}
                describedBy={errors.price ? 'price-error' : undefined}
                {...register('price', {
                  min: { value: 0, message: 'Price cannot be negative' },
                })}
              />
              <FieldError id="price-error">{errors.price?.message}</FieldError>
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Describe the pitch, surface, facilities…"
                {...register('description')}
              />
            </div>

            <div>
              <Label htmlFor="images">Image URLs</Label>
              <Textarea
                id="images"
                rows={3}
                placeholder="One image URL per line"
                {...register('images')}
              />
            </div>
          </CardBody>
          <CardFooter className="flex flex-col gap-3">
            {submitError && (
              <p role="alert" className="text-sm text-error">
                {submitError}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" loading={isSubmitting}>
                {submitLabel}
              </Button>
              <Link
                to="/owner/stadiums"
                className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.outline}`}
              >
                Cancel
              </Link>
            </div>
          </CardFooter>
        </Card>
      </form>
    </section>
  )
}
