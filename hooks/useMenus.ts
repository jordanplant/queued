import { PARKS } from '@/constants/parks'
import {
  MenuItem,
  MenuPlace,
  getPlaceItems,
  getResortIndex,
  groupItems,
} from '@/services/menus'
import { useEffect, useMemo, useState } from 'react'

// A place from a resort's index, tagged with which resort it belongs to
export type LoadedPlace = MenuPlace & { resortKey: string }

// Loads menu data for a trip: the trip's own parks first (so search works
// quickly), then everything else at those resorts in the background.
// parkIds are the trip's park ids, e.g. ["magic-kingdom", "epcot"].
export function useMenus(parkIds: string[]) {
  const [items, setItems] = useState<MenuItem[]>([])
  const [places, setPlaces] = useState<LoadedPlace[]>([])
  const [unavailableResorts, setUnavailableResorts] = useState<string[]>([])
  const [loading, setLoading] = useState(true) // trip parks still loading
  const [loadingMore, setLoadingMore] = useState(false) // rest of the resort loading
  const [error, setError] = useState<string | null>(null)

  // Effects compare arrays by reference, so use a stable string as the dependency
  const parkKey = [...parkIds].sort().join(',')

  useEffect(() => {
    // Set to true when the trip changes or the screen closes, so a slow
    // download from the previous trip can't overwrite the new trip's data
    let cancelled = false

    const load = async () => {
      setItems([])
      setPlaces([])
      setUnavailableResorts([])
      setError(null)
      setLoading(true)
      setLoadingMore(false)

      const resortKeys = [
        ...new Set(PARKS.filter((p) => parkIds.includes(p.id)).map((p) => p.resortKey)),
      ]

      try {
        // 1. Each resort's index: the list of parks, hotels and other places
        const all: LoadedPlace[] = []
        const unavailable: string[] = []
        for (const resortKey of resortKeys) {
          const index = await getResortIndex(resortKey)
          if (!index) unavailable.push(resortKey)
          else all.push(...index.files.map((f) => ({ ...f, resortKey })))
        }
        if (cancelled) return
        setPlaces(all)
        setUnavailableResorts(unavailable)

        const available = all.filter((p) => p.status === 'available')
        const isTripPark = (p: LoadedPlace) => p.type === 'park' && parkIds.includes(p.slug)

        // 2. The trip's parks, all at once
        const first = await Promise.all(
          available.filter(isTripPark).map((p) => getPlaceItems(p.resortKey, p)),
        )
        if (cancelled) return
        setItems(first.flat())
        setLoading(false)

        // 3. Everything else, one file at a time so the phone isn't flooded
        const rest = available.filter((p) => !isTripPark(p))
        if (rest.length) setLoadingMore(true)
        for (const place of rest) {
          try {
            const more = await getPlaceItems(place.resortKey, place)
            if (cancelled) return
            setItems((prev) => [...prev, ...more])
          } catch (e) {
            console.warn(`Could not load menu for ${place.name}`, e) // skip, keep going
          }
        }
        if (!cancelled) setLoadingMore(false)
      } catch (e) {
        console.error('Failed to load menus:', e)
        if (!cancelled) {
          setError('Menus could not be loaded. Check your connection and try again.')
          setLoading(false)
          setLoadingMore(false)
        }
      }
    }

    if (parkIds.length) load()
    else setLoading(false)

    return () => {
      cancelled = true
    }
  }, [parkKey])

  // Group into one entry per snack. Re-runs only when items change.
  const snacks = useMemo(() => groupItems(items), [items])

  return { snacks, places, unavailableResorts, loading, loadingMore, error }
}
