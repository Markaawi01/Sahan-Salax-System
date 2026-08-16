import { useState } from 'react'
import Button from '../../components/ui/Button'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Textarea from '../../components/ui/Textarea'
import FieldError from '../../components/ui/FieldError'
import Card, { CardBody, CardFooter, CardHeader } from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Modal from '../../components/ui/Modal'
import Table, {
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/ui/Table'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import ConfirmationState from '../../components/ui/ConfirmationState'
import StadiumCard from '../../components/booking/StadiumCard'
import AvailabilityStatus from '../../components/booking/AvailabilityStatus'
import TimeSlot from '../../components/booking/TimeSlot'
import TimeSlotGrid from '../../components/booking/TimeSlotGrid'
import BookingSummary from '../../components/booking/BookingSummary'

const COLOR_SWATCHES = [
  { name: 'Primary', className: 'bg-primary-600' },
  { name: 'Primary hover', className: 'bg-primary-700' },
  { name: 'Primary active', className: 'bg-primary-800' },
  { name: 'Secondary', className: 'bg-secondary-600' },
  { name: 'Success', className: 'bg-success' },
  { name: 'Warning', className: 'bg-warning' },
  { name: 'Error', className: 'bg-error' },
  { name: 'Info', className: 'bg-info' },
]

const DEMO_SLOTS = [
  { label: '08:00', status: 'available' },
  { label: '09:00', status: 'available' },
  { label: '10:00', status: 'booked' },
  { label: '11:00', status: 'available' },
  { label: '12:00', status: 'unavailable' },
  { label: '13:00', status: 'available' },
]

// Internal reference page — not part of the customer/owner product yet.
// Hosts the design-system primitives so they can be reviewed as a whole.
// Not linked from any nav; visit directly at /design-system.
export default function StyleGuidePage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState('08:00')
  const [emailError, setEmailError] = useState(false)

  return (
    <section className="mx-auto flex max-w-5xl flex-col gap-12 px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <h1 className="text-3xl font-bold text-foreground">Sahan Salax Design System</h1>
        <p className="mt-2 max-w-2xl text-muted">
          Reference page for the shared visual language: colors, typography, core UI
          components, and booking-specific presentational primitives. Nothing on this page
          is wired to real data or business rules.
        </p>
      </header>

      {/* Colors */}
      <section aria-labelledby="colors-heading" className="flex flex-col gap-4">
        <h2 id="colors-heading" className="text-xl font-semibold text-foreground">
          Color
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {COLOR_SWATCHES.map((swatch) => (
            <div key={swatch.name} className="flex flex-col gap-2">
              <div className={`h-16 w-full rounded-lg border border-border ${swatch.className}`} />
              <span className="text-sm text-muted">{swatch.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Typography */}
      <section aria-labelledby="type-heading" className="flex flex-col gap-3">
        <h2 id="type-heading" className="text-xl font-semibold text-foreground">
          Typography
        </h2>
        <h1 className="text-3xl font-bold text-foreground">Heading 1 / text-3xl</h1>
        <h2 className="text-2xl font-semibold text-foreground">Heading 2 / text-2xl</h2>
        <h3 className="text-xl font-semibold text-foreground">Heading 3 / text-xl</h3>
        <h4 className="text-lg font-semibold text-foreground">Heading 4 / text-lg</h4>
        <p className="text-base text-foreground">
          Body text / text-base — used for standard paragraph content and descriptions.
        </p>
        <p className="text-sm text-muted">Secondary text / text-sm text-muted</p>
        <p className="text-xs text-muted">Caption / text-xs text-muted</p>
      </section>

      {/* Buttons */}
      <section aria-labelledby="buttons-heading" className="flex flex-col gap-4">
        <h2 id="buttons-heading" className="text-xl font-semibold text-foreground">
          Buttons
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </section>

      {/* Forms */}
      <section aria-labelledby="forms-heading" className="flex flex-col gap-4">
        <h2 id="forms-heading" className="text-xl font-semibold text-foreground">
          Form controls
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="demo-email" required>
              Email
            </Label>
            <Input
              id="demo-email"
              type="email"
              placeholder="you@example.com"
              error={emailError}
              describedBy={emailError ? 'demo-email-error' : undefined}
              onChange={(event) => setEmailError(!event.target.value.includes('@'))}
            />
            <FieldError id="demo-email-error">
              {emailError ? 'Enter a valid email address.' : null}
            </FieldError>
          </div>
          <div>
            <Label htmlFor="demo-select">Stadium type</Label>
            <Select id="demo-select" defaultValue="">
              <option value="" disabled>
                Select a type
              </option>
              <option value="5-a-side">5-a-side</option>
              <option value="7-a-side">7-a-side</option>
              <option value="11-a-side">11-a-side</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="demo-notes">Notes</Label>
            <Textarea id="demo-notes" placeholder="Optional notes…" />
          </div>
        </div>
      </section>

      {/* Cards & Badges */}
      <section aria-labelledby="cards-heading" className="flex flex-col gap-4">
        <h2 id="cards-heading" className="text-xl font-semibold text-foreground">
          Cards &amp; badges
        </h2>
        <Card className="max-w-sm">
          <CardHeader>
            <h3 className="font-semibold text-foreground">Card title</h3>
          </CardHeader>
          <CardBody className="flex flex-wrap gap-2">
            <Badge variant="neutral">Neutral</Badge>
            <Badge variant="primary">Primary</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="success">Success</Badge>
            <Badge variant="warning">Warning</Badge>
            <Badge variant="error">Error</Badge>
            <Badge variant="info">Info</Badge>
          </CardBody>
          <CardFooter>
            <Button size="sm">Action</Button>
          </CardFooter>
        </Card>
      </section>

      {/* Modal */}
      <section aria-labelledby="modal-heading" className="flex flex-col gap-4">
        <h2 id="modal-heading" className="text-xl font-semibold text-foreground">
          Modal
        </h2>
        <div>
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Example dialog"
          footer={
            <>
              <Button variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => setModalOpen(false)}>Confirm</Button>
            </>
          }
        >
          <p className="text-sm text-muted">
            This is a presentational modal shell — wire up real confirm/cancel behavior per use
            case.
          </p>
        </Modal>
      </section>

      {/* Table */}
      <section aria-labelledby="table-heading" className="flex flex-col gap-4">
        <h2 id="table-heading" className="text-xl font-semibold text-foreground">
          Table
        </h2>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Stadium</TableHeaderCell>
              <TableHeaderCell>Type</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell>Bagaax Pitch 1</TableCell>
              <TableCell>7-a-side</TableCell>
              <TableCell>
                <AvailabilityStatus status="available" />
              </TableCell>
            </TableRow>
            <TableRow>
              <TableCell>Bagaax Pitch 2</TableCell>
              <TableCell>11-a-side</TableCell>
              <TableCell>
                <AvailabilityStatus status="limited" />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </section>

      {/* UI states */}
      <section aria-labelledby="states-heading" className="flex flex-col gap-4">
        <h2 id="states-heading" className="text-xl font-semibold text-foreground">
          Loading / empty / error / confirmation states
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <LoadingState />
          </Card>
          <Card>
            <EmptyState title="No stadiums yet" message="Add your first stadium to get started." />
          </Card>
          <Card>
            <ErrorState onRetry={() => {}} />
          </Card>
          <Card>
            <ConfirmationState title="Booking confirmed" message="A confirmation has been sent." />
          </Card>
        </div>
      </section>

      {/* Booking primitives */}
      <section aria-labelledby="booking-heading" className="flex flex-col gap-6">
        <h2 id="booking-heading" className="text-xl font-semibold text-foreground">
          Booking primitives
        </h2>

        <div className="max-w-sm">
          <StadiumCard
            name="Bagaax Stadium 1"
            type="7-a-side"
            capacity={14}
            location="Hargeisa"
            availability="available"
          />
        </div>

        <div>
          <h3 className="mb-2 text-sm font-medium text-foreground">Time slots</h3>
          <TimeSlotGrid>
            {DEMO_SLOTS.map((slot) => (
              <TimeSlot
                key={slot.label}
                label={slot.label}
                status={slot.status}
                selected={selectedSlot === slot.label}
                onSelect={() => setSelectedSlot(slot.label)}
              />
            ))}
          </TimeSlotGrid>
        </div>

        <div className="max-w-sm">
          <BookingSummary
            stadiumName="Bagaax Stadium 1"
            date="9 Aug 2026"
            time={selectedSlot}
            bookingType="One-time"
            footer={<Button size="sm">Continue</Button>}
          />
        </div>
      </section>
    </section>
  )
}
