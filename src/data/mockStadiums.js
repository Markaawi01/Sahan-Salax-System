// Temporary local mock data for stadium discovery pages.
//
// This is a stand-in for the `stadiums` table in supabase/schema.sql while
// Supabase isn't configured in this environment yet (VITE_SUPABASE_URL /
// VITE_SUPABASE_ANON_KEY are empty — see .env). The shape below intentionally
// mirrors the `stadiums` table columns 1:1 so this file can be deleted and
// swapped for a real Supabase query (see src/lib/stadiums.js) without
// changing any page code.
//
// Do NOT add fields here that don't exist on the `stadiums` table (e.g. no
// price, no fake ratings/reviews).
export const mockStadiums = [
  {
    id: 'a1111111-0000-0000-0000-000000000001',
    name: 'Bagaax Stadium 1',
    stadium_number: '1',
    stadium_type: '7-a-side',
    capacity: 14,
    description:
      'A well-maintained 7-a-side pitch with artificial turf, floodlights for evening play, and space for spectators along the sideline.',
    location: 'Hargeisa',
    images: [],
  },
  {
    id: 'a1111111-0000-0000-0000-000000000002',
    name: 'Bagaax Stadium 2',
    stadium_number: '2',
    stadium_type: '5-a-side',
    capacity: 10,
    description:
      'A compact 5-a-side salax, ideal for quick matches between friends or small tournaments.',
    location: 'Hargeisa',
    images: [],
  },
  {
    id: 'a2222222-0000-0000-0000-000000000003',
    name: 'Gacan Libaax Pitch',
    stadium_number: '1',
    stadium_type: '11-a-side',
    capacity: 22,
    description:
      'Full-size 11-a-side football stadium with natural grass, changing rooms, and covered seating.',
    location: 'Burao',
    images: [],
  },
  {
    id: 'a3333333-0000-0000-0000-000000000004',
    name: 'Toosan Salax',
    stadium_number: '1',
    stadium_type: '8-a-side',
    capacity: 16,
    description:
      'Popular neighbourhood pitch with a fast-paced synthetic surface and easy street access.',
    location: 'Berbera',
    images: [],
  },
  {
    id: 'a4444444-0000-0000-0000-000000000005',
    name: 'Horseed Football Ground',
    stadium_number: '3',
    stadium_type: '10-a-side',
    capacity: 20,
    description:
      'Mid-size stadium suited for competitive club matches, with dedicated parking nearby.',
    location: 'Hargeisa',
    images: [],
  },
  {
    id: 'a5555555-0000-0000-0000-000000000006',
    name: 'Dega Salax',
    stadium_number: '2',
    stadium_type: '5-a-side',
    capacity: 12,
    description: 'Small, budget-friendly pitch that is easy to book for casual weekend games.',
    location: 'Borama',
    images: [],
  },
]
