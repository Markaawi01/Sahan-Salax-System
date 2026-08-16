import { Route, Routes } from 'react-router'
import ProtectedRoute from './components/ProtectedRoute'
import PublicLayout from './components/layout/PublicLayout'
import DashboardLayout from './components/layout/DashboardLayout'

import HomePage from './pages/customer/HomePage'
import AboutPage from './pages/customer/AboutPage'
import ContactPage from './pages/customer/ContactPage'
import StadiumListingPage from './pages/customer/StadiumListingPage'
import StadiumDetailsPage from './pages/customer/StadiumDetailsPage'
import AvailabilityPage from './pages/customer/AvailabilityPage'
import BookingDetailsPage from './pages/customer/BookingDetailsPage'
import BookingConfirmationPage from './pages/customer/BookingConfirmationPage'
import MyBookingsPage from './pages/customer/MyBookingsPage'
import SignInPage from './pages/customer/SignInPage'
import SignUpPage from './pages/customer/SignUpPage'

import OwnerSignInPage from './pages/owner/OwnerSignInPage'
import OwnerSignUpPage from './pages/owner/OwnerSignUpPage'
import OwnerStatusPage from './pages/owner/OwnerStatusPage'
import OwnerDashboardPage from './pages/owner/OwnerDashboardPage'
import ManageStadiumsPage from './pages/owner/ManageStadiumsPage'
import StadiumFormPage from './pages/owner/StadiumFormPage'
import StadiumSchedulePage from './pages/owner/StadiumSchedulePage'
import OwnerBookingsPage from './pages/owner/OwnerBookingsPage'

import ForgotPasswordPage from './pages/shared/ForgotPasswordPage'
import ResetPasswordPage from './pages/shared/ResetPasswordPage'

import AdminSignInPage from './pages/admin/AdminSignInPage'
import AdminDashboardPage from './pages/admin/AdminDashboardPage'
import AdminReportsPage from './pages/admin/AdminReportsPage'
import AdminContactMessagesPage from './pages/admin/AdminContactMessagesPage'

import StyleGuidePage from './pages/dev/StyleGuidePage'

// Two layout shells cover every route below:
// - PublicLayout: header/nav + footer, for browsing, auth, and the booking flow.
// - DashboardLayout: sidebar shell, for signed-in account/owner areas.
function App() {
  return (
    <Routes>
      {/* customer / public routes */}
      <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
      <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
      <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
      <Route path="/stadiums" element={<PublicLayout><StadiumListingPage /></PublicLayout>} />
      <Route
        path="/stadiums/:stadiumId"
        element={<PublicLayout><StadiumDetailsPage /></PublicLayout>}
      />
      <Route path="/signin" element={<PublicLayout><SignInPage /></PublicLayout>} />
      <Route path="/signup" element={<PublicLayout><SignUpPage /></PublicLayout>} />

      {/* shared forgot/reset-password flow — used by customers, owners, and
          (incidentally, since it's plain Supabase Auth) admins alike. See
          src/lib/passwordReset.js. */}
      <Route path="/forgot-password" element={<PublicLayout><ForgotPasswordPage /></PublicLayout>} />
      <Route path="/reset-password" element={<PublicLayout><ResetPasswordPage /></PublicLayout>} />

      {/* owner auth: separate pages from the customer sign-in/up above, not
          a toggle on them — owners authenticate with username + password
          only (see src/lib/owners.js). */}
      <Route path="/owner/signin" element={<PublicLayout><OwnerSignInPage /></PublicLayout>} />
      <Route path="/owner/signup" element={<PublicLayout><OwnerSignUpPage /></PublicLayout>} />

      {/* Shown to a signed-in owner who isn't approved yet (or isn't email-
          verified yet) — ProtectedRoute's requireOwner gate redirects here
          automatically; only requires "signed in", not "approved", or this
          would redirect to itself. See OwnerStatusPage. */}
      <Route
        path="/owner/status"
        element={
          <ProtectedRoute>
            <PublicLayout>
              <OwnerStatusPage />
            </PublicLayout>
          </ProtectedRoute>
        }
      />

      {/* admin auth: plain email+password, no sign-up, deliberately not
          linked from Header.jsx (see src/lib/admins.js). */}
      <Route path="/admin/signin" element={<PublicLayout><AdminSignInPage /></PublicLayout>} />
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireAdmin>
            <DashboardLayout>
              <AdminDashboardPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/reports"
        element={
          <ProtectedRoute requireAdmin>
            <DashboardLayout>
              <AdminReportsPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/contact-messages"
        element={
          <ProtectedRoute requireAdmin>
            <DashboardLayout>
              <AdminContactMessagesPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      {/* internal design-system reference, not part of the product IA */}
      <Route path="/design-system" element={<PublicLayout><StyleGuidePage /></PublicLayout>} />

      {/* Availability / time-slot selection: same access level as browsing
          (no sign-in required) — StadiumDetailsPage links here directly as
          "Check availability". */}
      <Route
        path="/stadiums/:stadiumId/book"
        element={<PublicLayout><AvailabilityPage /></PublicLayout>}
      />

      {/* customer authenticated routes (still part of the public-facing booking journey) */}
      <Route
        path="/stadiums/:stadiumId/book/details"
        element={
          <ProtectedRoute>
            <PublicLayout>
              <BookingDetailsPage />
            </PublicLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/bookings/:bookingId/confirmation"
        element={
          <ProtectedRoute>
            <PublicLayout>
              <BookingConfirmationPage />
            </PublicLayout>
          </ProtectedRoute>
        }
      />

      {/* customer account area */}
      <Route
        path="/bookings"
        element={
          <ProtectedRoute>
            <DashboardLayout>
              <MyBookingsPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />

      {/* owner routes */}
      <Route
        path="/owner"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <OwnerDashboardPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/stadiums"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <ManageStadiumsPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/stadiums/new"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <StadiumFormPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/stadiums/:stadiumId/edit"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <StadiumFormPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/stadiums/:stadiumId/schedule"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <StadiumSchedulePage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/owner/bookings"
        element={
          <ProtectedRoute requireOwner>
            <DashboardLayout>
              <OwnerBookingsPage />
            </DashboardLayout>
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default App
