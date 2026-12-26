import { Platform } from 'react-native'
import { Directory, File, Paths } from 'expo-file-system'

// Menu data published by Coaster Cuisine (jordanplant/coaster-cuisine-data)
const BASE_URL = 'https://jordanplant.github.io/coaster-cuisine-data'

// --- Types ---

// One place in a resort's index.json: a park, hotel or other location
export type MenuPlace = {
  path: string | null // e.g. "parks/magic-kingdom.json"; null when unavailable
  slug: string
  name: string
  type: 'park' | 'hotel' | 'other'
  status: 'available' | 'unavailable'
  itemCount: number
  lastUpdated: string | null
}

export type ResortIndex = {
  generatedAt: string
  resortKey: string
  resortName: string
  files: MenuPlace[]
}

// One menu item, using Coaster Cuisine's field names
export type MenuItem = {
  id: string
  resortId: string
  parkId: string | null
  restaurant: string
  location: string | null
  serviceType: string | null
  item: string
  description: string | null
  price: number | null
  currency: string | null
  suitableFor: string[] | null
}

// --- Cache ---
// Files are saved under the app's cache folder, e.g. menus/wdw/parks/magic-kingdom.json.
// The OS may clear the cache when storage is low; we just download again if so.
// expo-file-system has no file storage on web, so web always downloads.

const canCache = Platform.OS !== 'web'

const cacheFile = (resortKey: string, path: string) =>
  new File(Paths.cache, 'menus', resortKey, path)

const readCache = async (file: File): Promise<any | null> => {
  if (!canCache) return null
  try {
    return file.exists ? JSON.parse(await file.text()) : null
  } catch {
    return null // unreadable cache counts as no cache
  }
}

const writeCache = (file: File, text: string) => {
  if (!canCache) return
  try {
    file.parentDirectory.create({ intermediates: true, idempotent: true })
    file.writeSync(text)
  } catch (e) {
    console.warn('Could not cache menu file', e) // not fatal: we still have the data
  }
}

// --- Index ---

// Returns the resort's list of places, or null if the resort has no menu data
// (e.g. Disneyland Paris before it's added to Coaster Cuisine).
export const getResortIndex = async (resortKey: string): Promise<ResortIndex | null> => {
  const file = cacheFile(resortKey, 'index.json')

  try {
    const res = await fetch(`${BASE_URL}/${resortKey}/index.json`)
    if (res.status === 404) return null
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const text = await res.text()
    writeCache(file, text)
    return JSON.parse(text)
  } catch (e) {
    // Offline or server error: fall back to the last saved index, if any
    const cached = await readCache(file)
    if (cached) return cached
    throw e
  }
}

// --- Place files ---

// Keeps only the fields Queued uses, and drops duplicates. The same item often
// appears on several menus (breakfast, lunch...) but shares one id.
const toMenuItems = (rows: any[]): MenuItem[] => {
  const seen = new Set<string>()
  const items: MenuItem[] = []
  for (const row of rows) {
    if (!row.id || seen.has(row.id)) continue
    seen.add(row.id)
    items.push({
      id: row.id,
      resortId: row.resortId,
      parkId: row.parkId ?? null,
      restaurant: row.restaurant,
      location: row.location ?? null,
      serviceType: row.serviceType ?? null,
      item: row.item,
      description: row.description ?? null,
      price: row.price ?? null,
      currency: row.currency ?? null,
      suitableFor: row.suitableFor ?? null,
    })
  }
  return items
}

// Returns the menu items for one place. Uses the saved copy when it's from the
// same refresh as the index (generatedAt matches lastUpdated); otherwise downloads.
export const getPlaceItems = async (resortKey: string, place: MenuPlace): Promise<MenuItem[]> => {
  if (!place.path) return []
  const file = cacheFile(resortKey, place.path)

  const cached = await readCache(file)
  if (cached && cached.generatedAt === place.lastUpdated) {
    return toMenuItems(cached.rows)
  }

  try {
    const res = await fetch(`${BASE_URL}/${resortKey}/${place.path}`)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const text = await res.text()
    writeCache(file, text)
    return toMenuItems(JSON.parse(text).rows)
  } catch (e) {
    // Offline: an older saved copy is better than nothing
    if (cached) return toMenuItems(cached.rows)
    throw e
  }
}

// --- Grouping ---
// A saved snack is "the item, wherever it's sold", so search shows one entry
// per snack with every place that sells it, rather than one row per restaurant.

// One place selling a snack
export type SnackPlace = {
  menuItemId: string
  restaurant: string
  location: string | null
  parkId: string | null
  resortId: string
  price: number | null
  currency: string | null
  allergyFriendly: string[] // e.g. ["sesame", "peanut/tree nut"]
}

// One snack, grouped across every place that sells it
export type SnackOption = {
  key: string // itemKey(), e.g. "mickey pretzel"
  name: string // display name, e.g. "Mickey Pretzel"
  description: string | null
  places: SnackPlace[]
  parkIds: string[] // parks where it's sold (empty if only at hotels etc.)
  resortIds: string[]
  minPrice: number | null
  maxPrice: number | null // same as minPrice when every place charges the same
  currency: string | null
}

// Disney lists allergy versions as separate items, e.g.
// "Churro Loops - Sesame Allergy-Friendly". Splits off that ending.
const ALLERGY_SUFFIX = /\s*[-–]\s*([^-–]+?)\s+allergy[- ]friendly\s*$/i

const splitAllergyFriendly = (name: string): { base: string; tag: string | null } => {
  const match = name.match(ALLERGY_SUFFIX)
  if (!match) return { base: name.trim(), tag: null }
  return { base: name.slice(0, match.index).trim(), tag: match[1].trim().toLowerCase() }
}

// Normalised name used to decide when two items are the same snack:
// "Mickey-shaped Pretzel" and "Mickey Pretzel" both become "mickey pretzel".
export const itemKey = (name: string): string =>
  splitAllergyFriendly(name)
    .base.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // accents: café -> cafe
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ') // "(4 Strips)", "(5 Count)"
    .replace(/[™®©]/g, '')
    .replace(/-?\bshaped\b/g, ' ') // "Mickey-shaped" -> "Mickey"
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

export const groupItems = (items: MenuItem[]): SnackOption[] => {
  const groups = new Map<
    string,
    { names: Map<string, number>; description: string | null; places: Map<string, SnackPlace> }
  >()

  for (const it of items) {
    const key = itemKey(it.item)
    if (!key) continue
    const { base, tag } = splitAllergyFriendly(it.item)

    let group = groups.get(key)
    if (!group) {
      group = { names: new Map(), description: null, places: new Map() }
      groups.set(key, group)
    }
    group.names.set(base, (group.names.get(base) ?? 0) + 1)
    if (!group.description && it.description) group.description = it.description

    // Allergy versions at the same restaurant count as one place with extra tags
    const placeKey = `${it.restaurant}|${it.location ?? ''}`
    let place = group.places.get(placeKey)
    if (!place) {
      place = {
        menuItemId: it.id,
        restaurant: it.restaurant,
        location: it.location,
        parkId: it.parkId,
        resortId: it.resortId,
        price: it.price,
        currency: it.currency,
        allergyFriendly: [],
      }
      group.places.set(placeKey, place)
    }
    if (place.price == null && it.price != null) place.price = it.price
    if (tag && !place.allergyFriendly.includes(tag)) place.allergyFriendly.push(tag)
  }

  return [...groups.entries()].map(([key, group]) => {
    const places = [...group.places.values()]
    const prices = places.map((p) => p.price).filter((p): p is number => p != null)
    // Display the most common wording, e.g. "Mickey Pretzel" over "Mickey-shaped Pretzel"
    const name = [...group.names.entries()].sort((a, b) => b[1] - a[1])[0][0]
    return {
      key,
      name,
      description: group.description,
      places,
      parkIds: [...new Set(places.map((p) => p.parkId).filter((p): p is string => !!p))],
      resortIds: [...new Set(places.map((p) => p.resortId))],
      minPrice: prices.length ? Math.min(...prices) : null,
      maxPrice: prices.length ? Math.max(...prices) : null,
      currency: places.find((p) => p.currency)?.currency ?? null,
    }
  })
}
