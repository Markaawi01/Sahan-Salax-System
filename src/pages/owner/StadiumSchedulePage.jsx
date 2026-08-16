import { useCallback, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router'
import { FiCheck, FiClock, FiEdit2, FiTrash2, FiX } from 'react-icons/fi'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Card, { CardBody, CardHeader } from '../../components/ui/Card'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Button from '../../components/ui/Button'
import { fetchStadiumById } from '../../lib/stadiums'
import {
  addAvailabilityRule,
  fetchAvailabilityRules,
  removeAvailabilityRule,
  updateAvailabilityRule,
} from '../../lib/availability'

// Day-of-week 0-6, matching stadium_availability.day_of_week / Date#getDay().
const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

// Availability/time-slot configuration for a single stadium. Availability is
// per-stadium — do not assume every stadium shares the same operating hours,
// and never merge schedules across a single owner's stadiums.
export default function StadiumSchedulePage() {
  const { stadiumId } = useParams()

  const [stadium, setStadium] = useState(null)
  const [rules, setRules] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success
  const [submitError, setSubmitError] = useState(null)
  const [removingId, setRemovingId] = useState(null)

  // Inline-edit state for a single row at a time: which rule (by id) is
  // currently in edit mode, its in-progress field values, and whether a save
  // is in flight. Mirrors the "View, Edit, Delete" pattern per row rather
  // than a separate modal/page, matching how compact each rule row already
  // is.
  const [editingId, setEditingId] = useState(null)
  const [editValues, setEditValues] = useState({ dayOfWeek: '1', startTime: '08:00', endTime: '09:00' })
  const [editError, setEditError] = useState(null)
  const [savingId, setSavingId] = useState(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({
    defaultValues: { dayOfWeek: '1', startTime: '08:00', endTime: '09:00' },
  })

  const load = useCallback(() => {
    setStatus('loading')
    Promise.all([fetchStadiumById(stadiumId), fetchAvailabilityRules(stadiumId)])
      .then(([stadiumData, rulesData]) => {
        setStadium(stadiumData)
        setRules(rulesData)
        setStatus('success')
      })
      .catch(() => {
        setStatus('error')
      })
  }, [stadiumId])

  useEffect(() => {
    load()
  }, [load])

  const onSubmit = async (data) => {
    setSubmitError(null)
    if (data.startTime >= data.endTime) {
      setSubmitError('Start time must be before end time.')
      return
    }

    try {
      const rule = await addAvailabilityRule(stadiumId, {
        dayOfWeek: Number(data.dayOfWeek),
        startTime: data.startTime,
        endTime: data.endTime,
      })
      setRules((current) =>
        [...current, rule].sort(
          (a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time),
        ),
      )
      reset({ dayOfWeek: data.dayOfWeek, startTime: '08:00', endTime: '09:00' })
    } catch (error) {
      setSubmitError(error.message || 'Could not add this time range. Please try again.')
    }
  }

  const handleRemove = async (rule) => {
    setSubmitError(null)
    setRemovingId(rule.id)
    try {
      await removeAvailabilityRule(rule.id, stadiumId)
      setRules((current) => current.filter((item) => item.id !== rule.id))
    } catch (error) {
      setSubmitError(error.message || 'Could not remove this time range. Please try again.')
    } finally {
      setRemovingId(null)
    }
  }

  const handleEditStart = (rule) => {
    setEditError(null)
    setEditingId(rule.id)
    setEditValues({
      dayOfWeek: String(rule.day_of_week),
      startTime: rule.start_time?.slice(0, 5) ?? '08:00',
      endTime: rule.end_time?.slice(0, 5) ?? '09:00',
    })
  }

  const handleEditCancel = () => {
    setEditingId(null)
    setEditError(null)
  }

  const handleEditSave = async (rule) => {
    setEditError(null)
    if (editValues.startTime >= editValues.endTime) {
      setEditError('Start time must be before end time.')
      return
    }

    setSavingId(rule.id)
    try {
      const updated = await updateAvailabilityRule(
        rule.id,
        {
          dayOfWeek: Number(editValues.dayOfWeek),
          startTime: editValues.startTime,
          endTime: editValues.endTime,
        },
        stadiumId,
      )
      setRules((current) =>
        current
          .map((item) => (item.id === rule.id ? updated : item))
          .sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)),
      )
      setEditingId(null)
    } catch (error) {
      setEditError(error.message || 'Could not save this time range. Please try again.')
    } finally {
      setSavingId(null)
    }
  }

  if (status === 'loading') {
    return (
      <section className="mx-auto max-w-3xl px-6 py-8">
        <LoadingState label="Loading schedule…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-3xl px-6 py-8">
        <ErrorState message="We couldn't load this schedule. Please try again." onRetry={load} />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-3xl px-6 py-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to="/owner/stadiums" className="hover:text-foreground">
          &lsaquo; My Stadiums
        </Link>
      </nav>

      <h1>Schedule{stadium?.name ? ` — ${stadium.name}` : ''}</h1>
      <p className="mt-2 text-muted">
        Set the weekly hours this stadium is open for booking. Each day can have its own hours.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6">
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-foreground">Add weekly hours</h3>
          </CardHeader>
          <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-3">
            <div className="sm:flex-1">
              <Label htmlFor="dayOfWeek">Day</Label>
              <Select id="dayOfWeek" {...register('dayOfWeek')}>
                {DAY_LABELS.map((label, index) => (
                  <option key={label} value={index}>
                    {label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="sm:flex-1">
              <Label htmlFor="startTime">Start time</Label>
              <Input id="startTime" type="time" {...register('startTime', { required: true })} />
            </div>

            <div className="sm:flex-1">
              <Label htmlFor="endTime">End time</Label>
              <Input id="endTime" type="time" {...register('endTime', { required: true })} />
            </div>

            <Button type="submit" loading={isSubmitting} className="sm:mb-0.5">
              <FiClock className="h-4 w-4" aria-hidden="true" />
              Add
            </Button>
          </CardBody>
        </Card>
        {submitError && (
          <p role="alert" className="mt-3 text-sm text-error">
            {submitError}
          </p>
        )}
      </form>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-foreground">Weekly hours</h2>

        {rules.length === 0 ? (
          <EmptyState
            icon={FiClock}
            title="No hours configured yet"
            message="Add your first weekly time range above so customers can start booking."
          />
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {rules.map((rule) => {
              const isEditing = editingId === rule.id
              const ruleLabel = `${DAY_LABELS[rule.day_of_week]} ${rule.start_time?.slice(0, 5)}–${rule.end_time?.slice(0, 5)}`

              if (isEditing) {
                return (
                  <li
                    key={rule.id}
                    className="rounded-lg border border-primary-200 bg-surface px-4 py-3"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-3">
                      <div className="sm:flex-1">
                        <Label htmlFor={`edit-day-${rule.id}`}>Day</Label>
                        <Select
                          id={`edit-day-${rule.id}`}
                          value={editValues.dayOfWeek}
                          onChange={(event) =>
                            setEditValues((current) => ({ ...current, dayOfWeek: event.target.value }))
                          }
                        >
                          {DAY_LABELS.map((label, index) => (
                            <option key={label} value={index}>
                              {label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="sm:flex-1">
                        <Label htmlFor={`edit-start-${rule.id}`}>Start time</Label>
                        <Input
                          id={`edit-start-${rule.id}`}
                          type="time"
                          value={editValues.startTime}
                          onChange={(event) =>
                            setEditValues((current) => ({ ...current, startTime: event.target.value }))
                          }
                        />
                      </div>
                      <div className="sm:flex-1">
                        <Label htmlFor={`edit-end-${rule.id}`}>End time</Label>
                        <Input
                          id={`edit-end-${rule.id}`}
                          type="time"
                          value={editValues.endTime}
                          onChange={(event) =>
                            setEditValues((current) => ({ ...current, endTime: event.target.value }))
                          }
                        />
                      </div>
                      <div className="flex gap-2 sm:mb-0.5">
                        <Button
                          type="button"
                          size="sm"
                          loading={savingId === rule.id}
                          onClick={() => handleEditSave(rule)}
                          aria-label={`Save changes to ${ruleLabel}`}
                        >
                          <FiCheck className="h-4 w-4" aria-hidden="true" />
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleEditCancel}
                          aria-label="Cancel editing"
                        >
                          <FiX className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    {editError && (
                      <p role="alert" className="mt-2 text-sm text-error">
                        {editError}
                      </p>
                    )}
                  </li>
                )
              }

              return (
                <li
                  key={rule.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3"
                >
                  <span className="text-sm text-foreground">
                    <span className="font-medium">{DAY_LABELS[rule.day_of_week]}</span>{' '}
                    <span className="text-muted">
                      {rule.start_time?.slice(0, 5)} – {rule.end_time?.slice(0, 5)}
                    </span>
                  </span>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditStart(rule)}
                      aria-label={`Edit ${ruleLabel}`}
                    >
                      <FiEdit2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      loading={removingId === rule.id}
                      onClick={() => handleRemove(rule)}
                      aria-label={`Remove ${ruleLabel}`}
                    >
                      <FiTrash2 className="h-4 w-4 text-error" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
