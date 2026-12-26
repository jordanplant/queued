## QD — Queued

> Your theme park day, sorted.

A personal React Native app for planning and tracking theme park trips. Built for Walt Disney World, Disneyland, and Universal parks worldwide.

---

## Changelog

### v0.6

- Queue timer: swipe an open ride in Wait Times to start timing your queue, one ride at a time
- Timer pill shown across all tabs, with elapsed time and progress against the wait posted when you joined
- Queue timer sheet: mark as boarded to compare your actual wait with the posted one, or leave the queue to discard the timer
- "Still queuing?" lock-screen notification once the posted wait has passed, with a "Still waiting" option that asks again in 10 minutes
- Queue timer warns you if the ride goes down or closes while you wait
- Queue logs stored in Appwrite, so a running timer survives an app restart. Forgotten timers are discarded automatically
- Snack search now uses [Coaster Cuisine](https://github.com/jordanplant/coaster-cuisine-data) menu data for the current trip's resorts: trip parks load first, then hotels and other places in the background
- Menus cached on device, so saved copies still work offline
- Search results grouped into one entry per snack, with location count and price range, instead of one row per restaurant
- "Where to get it" sheet: every place selling a snack, grouped by park with trip parks first, with prices and allergy-friendly options
- Snack locations open in Apple Maps or Google Maps. iPhone asks the first time, and the choice can be changed in Settings
- Park picker added to the add/edit snack form, which also sets the snack's resort and currency
- Park filter now matches on park ID, and includes snacks the menus list at that park
- Prices shown in the park's local currency
- Saved snack fields renamed to match the new Appwrite schema
- Login clears any leftover session before signing in
- Login and register support password autofill, Next/Go keyboard keys, and tap outside to close the keyboard
- Fixed search text clipping on iOS, and swipe buttons showing through snack rows when pressed
- Upgraded to Expo SDK 58 (React Native 0.88, Reanimated 4.7)

### v0.5.3

- Quick date presets (+7 / +10 / +14 nights) when creating a trip — requires Start Date first, manual entry still available
- End Date auto-clears if a Start Date change makes it invalid
- Clock Format, Temperature, and Date Format settings now persist to the user's Appwrite account (`prefs`) and load on login
- Clock Format applied across Wait Times (attraction/show times, park hours, last updated), Itinerary (block/event times, timeline ruler), and Weather (sunset, forecast slots)
- Temperature applied to Weather — client-side conversion to °F for display, including wind speed to mph; unit letter now shown alongside every temperature
- Date Format applied to trip date displays across Trip Detail, Today, and Profile
- `formatClockTime`, `convertTemp`, and `convertWindSpeed` helpers added to `lib/utils.ts`
- Delete button added to the itinerary block/event edit modal, alongside the existing long-press delete
- Fixed deprecated `DateTimePicker` `onChange` warning — switched to `onValueChange`

### v0.5

- Profile redesigned with initials avatar, stats grid (trips, snacks saved, snacks eaten, favourites)
- Cog dropdown on profile — settings and logout in one place
- Settings screen with placeholder toggles for clock format, temperature, and date format
- Achievements section on profile — grid of locked achievements with tap-to-open modal
- `constants/achievements.ts` + `components/AchievementGrid.tsx` extracted as standalone files
- Trip cards sorted with upcoming first, past trips below a divider
- Trip status derived from dates rather than stored Appwrite field
- Trip detail screen has placeholder stats row (snacks, favourites, most ridden, distance)
- `formatDateRange` helper in `lib/utils.ts` for consistent date display across the app
- `AuthContext` now exposes `currentTrip` / `setCurrentTrip` with `pickCurrentTrip` logic
- Today tab has inline dropdown trip switcher with skeleton loading during switches
- Wait Times and Snacks consume `currentTrip` from context, removing independent `getTrips` calls
- `getAllFavourites` added to `services/favourites.ts` for user-level favourite counts

### v0.4

- Snack tracker — search Disney menu data, add snacks to your list, filter by park
- Mark snacks as complete, rate them, edit details
- Snacks stored globally per user in Appwrite
- Itinerary day planner — timeline view per trip day
- Park blocks — full day, AM, PM, or custom time ranges with per-park colours
- Events — specific reservations (dining, shows) pinned to a time
- Events rendered on top of park blocks with park accent colour indicator
- Day selector — horizontal scroll of trip dates, auto-scrolls to first item
- Expand earlier/later — extend the timeline in 2-hour increments
- Overlap detection — diagonal stripe pattern shown on conflicting blocks
- Conflict resolution — auto-adjust or remove conflicting block when overlap exceeds 50%
- Edit blocks and events — tap to edit, long press to delete
- Park picker filtered to trip parks only, highlights parks already on schedule
- Time picker — native OS wheel, defaults to 9am for new items
- Splash screen — logo, app name, tagline with fade transition

### v0.3

- Live wait times screen with attractions, shows, and character meets tabs
- Park hours bar showing open, close, early entry, and special events
- Park selector pulled from your next upcoming trip
- Browse any park via the "More" modal without needing a trip
- Browsing mode — if no trips planned, random parks load so the screen is always useful
- Favourites — swipe or long press any attraction, show, or character meet to favourite it
- Favourites float to the top of each tab with a heart indicator
- Favourites stored per-park in Appwrite
- Haptic feedback on long press
- Showtime filtering — past times removed automatically, shows with no times hidden entirely
- Full dark/light colour token system wired across the app

### v0.2

- Trip detail screen with name, resort, park chips, and dates
- Date picker — native iOS spinner with Done button
- Dates stored as ISO strings, displayed as YYYY-MM-DD
- Edit trip modal — slides up pre-filled from detail screen or swipe action
- Delete trip with swipe gesture and confirmation dialog
- Today tab countdown — next upcoming trip with days to go
- Correct back navigation across all screens
- GestureHandlerRootView added for swipe support

### v0.1

- App scaffold with five tabs (Today, Wait Times, Snacks, Itinerary, Profile)
- Auth — register, login, logout, session persistence
- Trip creation and listing
- Parks data for all Disney and Universal parks worldwide with per-park accent colours
- Appwrite connected for auth and database
- NativeWind configured for styling

---

## Features

- [x] Auth — register, login, logout, session persistence
- [x] Trip creation and listing
- [x] Parks data for all Disney and Universal parks worldwide
- [x] Trip detail screen
- [x] Date picker
- [x] Edit and delete trips
- [x] Countdown on dashboard
- [x] Live wait times with shows, characters, and park hours
- [x] Favourites — swipe or long press, stored in Appwrite
- [x] Browsing mode — browse any park without a trip
- [x] Park colours — UI elements themed to the selected park
- [x] Queue timer — time your wait against the posted time, with a lock-screen reminder
- [x] Snack tracker — search, add, edit, complete, rate
- [x] Snack locations — where to get each snack, with maps links
- [x] Snack filter by trip parks
- [x] Itinerary day planner — timeline with park blocks and events
- [x] Shared trip context — all tabs read from a single current trip
- [x] Trip switcher — switch active trip from the Today tab
- [x] Profile — avatar, stats, achievements, settings
- [x] Settings screen — clock format, temperature, date format, maps app
- [ ] Weather widget
- [ ] Achievements wired to real unlock conditions
- [ ] Trip stats wired to real data
- [ ] Push notifications for ride wait times
- [ ] Queue games
- [ ] Safari / animal checklist
- [ ] Trip stats and history

---

## Tech Stack

|            |                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------- |
| Framework  | [Expo](https://expo.dev) + [Expo Router](https://expo.github.io/router)                  |
| Language   | TypeScript                                                                               |
| Styling    | [NativeWind](https://nativewind.dev) (Tailwind CSS for React Native)                     |
| Backend    | [Appwrite](https://appwrite.io)                                                          |
| Animations | [React Native Reanimated](https://docs.swmansion.com/react-native-reanimated/)           |
| Gestures   | [React Native Gesture Handler](https://docs.swmansion.com/react-native-gesture-handler/) |

---

## Project Structure

```
app/
├── (auth)/ # Login & register screens
├── (tabs)/ # Main tab navigation
│ ├── index.tsx # Today / dashboard
│ ├── waittimes.tsx # Live wait times
│ ├── snacks.tsx # Snack tracker
│ ├── itinerary.tsx # Day planner
│ └── profile.tsx # Trips, stats & account
├── trip/
│ ├── new.tsx # Create a trip
│ └── [id].tsx # Trip detail
└── settings.tsx # App settings

lib/
├── appwrite.ts # Appwrite client
├── auth.ts # Auth functions
├── haptics.ts # Haptic feedback wrapper
├── notifications.ts # Queue timer local notifications
├── maps.ts # Opens locations in Apple or Google Maps
└── utils.ts # Shared helpers (toDateOnly, formatTripDate, formatDateRange, formatPrice)

services/
├── trips.ts # Trip CRUD
├── waitTimes.ts # Live wait times, shows, character meets
├── favourites.ts # Favourites CRUD
├── queueLogs.ts # Queue timer CRUD
├── snacks.ts # Snack CRUD
├── menus.ts # Menu data download, caching and grouping
├── itinerary.ts # Itinerary CRUD
└── weather.ts # Weather fetch

hooks/
├── useFavourites.ts # Favourite toggle with optimistic updates
├── useSnacks.ts # Snack state and actions
├── useMenus.ts # Menu loading for the current trip
├── useQueueTimer.ts # Live elapsed time and status colours
└── useItinerary.ts # Itinerary state, conflict detection, batched updates

components/
├── SwipeableRow.tsx # Reusable swipe action component
├── QueuePill.tsx # Running queue timer pill
├── QueueSheet.tsx # Queue timer sheet
├── SnackSheet.tsx # "Where to get it" sheet
├── AchievementGrid.tsx # Achievements grid and modal
└── today/ # Today tab subcomponents

context/
├── AuthContext.tsx # Global auth + current trip state
└── QueueContext.tsx # Active queue timer state

constants/
├── parks.ts # All parks data + colours
├── Colors.ts # Theme colour tokens
└── achievements.ts # Achievements data
```

---

## Notes

This is a personal project built for fun. Not affiliated with Disney or Universal.
