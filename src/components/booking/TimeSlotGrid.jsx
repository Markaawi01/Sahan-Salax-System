// Responsive grid shell for laying out TimeSlot buttons. Column count grows
// with viewport width so slots stay comfortably tappable on mobile.
export default function TimeSlotGrid({ children }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {children}
    </div>
  )
}
