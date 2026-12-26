import { useAuth } from '@/context/AuthContext'
import {
  ItineraryItem,
  createItineraryItem,
  deleteItineraryItem,
  getItineraryItems,
  updateItineraryItem,
} from '@/services/itinerary'
import { useEffect, useRef, useState } from 'react'

export type GroupedItinerary = {
  [date: string]: ItineraryItem[]
}

export const useItinerary = () => {
  // The same trip Today, Wait Times and Snacks use, so the switcher moves all four
  const { currentTrip } = useAuth()
  const tripId = currentTrip?.$id ?? null
  const [items, setItems] = useState<ItineraryItem[]>([])
  const itemsRef = useRef<ItineraryItem[]>([])
  const [grouped, setGrouped] = useState<GroupedItinerary>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const groupByDate = (items: ItineraryItem[]): GroupedItinerary => {
    return items.reduce((acc, item) => {
      if (!acc[item.date]) acc[item.date] = []
      acc[item.date].push(item)
      return acc
    }, {} as GroupedItinerary)
  }

  // Load the trip's items, and again whenever a different trip is chosen
  useEffect(() => {
    // Clear the last trip's items first, so they never show under the new trip
    itemsRef.current = []
    setItems([])
    setGrouped({})
    setError(null)

    if (!tripId) {
      setLoading(false)
      return
    }

    // Ignore the response if the trip changes again before it arrives
    let cancelled = false
    setLoading(true)
    getItineraryItems(tripId)
      .then((data) => {
        if (cancelled) return
        itemsRef.current = data
        setItems(data)
        setGrouped(groupByDate(data))
      })
      .catch(() => {
        if (!cancelled) setError('Failed to load itinerary')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [tripId])

  const addItem = async (item: Omit<ItineraryItem, '$id' | '$createdAt'>) => {
    const created = await createItineraryItem(item)
    const newItem = created as unknown as ItineraryItem
    const updated = [...itemsRef.current, newItem].sort((a, b) => a.time - b.time)
    itemsRef.current = updated
    setItems(updated)
    setGrouped(groupByDate(updated))
  }

  const updateItem = async (id: string, data: Partial<ItineraryItem>) => {
    await updateItineraryItem(id, data)
    const updated = itemsRef.current
      .map(i => i.$id === id ? { ...i, ...data } : i)
      .sort((a, b) => a.time - b.time)
    itemsRef.current = updated
    setItems(updated)
    setGrouped(groupByDate(updated))
  }

  const removeItem = async (id: string) => {
    await deleteItineraryItem(id)
    const updated = itemsRef.current.filter(i => i.$id !== id)
    itemsRef.current = updated
    setItems(updated)
    setGrouped(groupByDate(updated))
  }

  const updateAndAddItem = async (
    updateId: string,
    updateData: Partial<ItineraryItem>,
    newItem: Omit<ItineraryItem, '$id' | '$createdAt'>
  ) => {
    await updateItineraryItem(updateId, updateData)
    const created = await createItineraryItem(newItem)
    const createdItem = created as unknown as ItineraryItem

    const updated = [
      ...itemsRef.current.map(i => i.$id === updateId ? { ...i, ...updateData } : i),
      createdItem,
    ].sort((a, b) => a.time - b.time)

    itemsRef.current = updated
    setItems(updated)
    setGrouped(groupByDate(updated))
  }

  const removeAndAddItem = async (
    removeId: string,
    newItem: Omit<ItineraryItem, '$id' | '$createdAt'>
  ) => {
    await deleteItineraryItem(removeId)
    const created = await createItineraryItem(newItem)
    const createdItem = created as unknown as ItineraryItem

    const updated = [
      ...itemsRef.current.filter(i => i.$id !== removeId),
      createdItem,
    ].sort((a, b) => a.time - b.time)

    itemsRef.current = updated
    setItems(updated)
    setGrouped(groupByDate(updated))
  }

  return {
    activeTrip: currentTrip,
    grouped,
    loading,
    error,
    addItem,
    updateItem,
    updateAndAddItem,
    removeAndAddItem,
    removeItem,
  }
}