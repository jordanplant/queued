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
    file.write(text)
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
