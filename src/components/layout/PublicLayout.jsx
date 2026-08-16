import Header from '../Header'
import Footer from '../Footer'

// Shell for public/customer-facing pages: header, main content, footer.
export default function PublicLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}
