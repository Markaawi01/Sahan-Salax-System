import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import FieldError from '../../components/ui/FieldError'
import Card, { CardBody, CardFooter, CardHeader } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import ConfirmationState from '../../components/ui/ConfirmationState'
import { submitContactMessage } from '../../lib/contact'

// Public "Contact Us" form: name, email, message. Anyone can submit, signed
// in or not (contact_messages_insert_public RLS — see src/lib/contact.js).
// There is no server-side trim/validation on this table, so required-field
// checks below are the only enforcement, same as every other form here.
export default function ContactPage() {
  const [sent, setSent] = useState(false)
  const [submitError, setSubmitError] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)
    try {
      await submitContactMessage({
        name: data.name.trim(),
        email: data.email.trim(),
        message: data.message.trim(),
      })
      setSent(true)
    } catch (error) {
      setSubmitError(error.message || 'Could not send your message. Please try again.')
    }
  }

  if (sent) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
        <ConfirmationState
          title="Message sent"
          message="Thanks for reaching out — we've received your message and will get back to you soon."
          action={
            <Link to="/" className="text-sm font-medium text-primary-600 hover:text-primary-700">
              Back to home
            </Link>
          }
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Contact us</h1>
      <p className="mb-6 text-sm text-muted">
        Questions, feedback, or need help with a booking? Send us a message and we'll get back to
        you.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-foreground">Your message</h3>
          </CardHeader>
          <CardBody className="flex flex-col gap-4">
            <div>
              <Label htmlFor="name" required>
                Name
              </Label>
              <Input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Your full name"
                error={!!errors.name}
                describedBy={errors.name ? 'name-error' : undefined}
                {...register('name', { required: true })}
              />
              <FieldError id="name-error">{errors.name ? 'Name is required' : null}</FieldError>
            </div>

            <div>
              <Label htmlFor="email" required>
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                error={!!errors.email}
                describedBy={errors.email ? 'email-error' : undefined}
                {...register('email', { required: true })}
              />
              <FieldError id="email-error">{errors.email ? 'Email is required' : null}</FieldError>
            </div>

            <div>
              <Label htmlFor="message" required>
                Message
              </Label>
              <Textarea
                id="message"
                placeholder="How can we help?"
                error={!!errors.message}
                describedBy={errors.message ? 'message-error' : undefined}
                {...register('message', { required: true })}
              />
              <FieldError id="message-error">
                {errors.message ? 'Message is required' : null}
              </FieldError>
            </div>
          </CardBody>
          <CardFooter className="flex flex-col gap-3">
            {submitError && (
              <p role="alert" className="text-sm text-error">
                {submitError}
              </p>
            )}
            <Button type="submit" fullWidth loading={isSubmitting}>
              Send message
            </Button>
          </CardFooter>
        </Card>
      </form>
    </section>
  )
}
