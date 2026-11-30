import { useEffect, useState } from 'react'
import { loadFromStorage, saveToStorage } from '../services/storage'

/**
 * Works like useState, but also saves the value in localStorage.
 *
 * 1. On first load, it reads the saved value (or uses getDefaultValue if nothing is saved).
 * 2. Whenever the value changes, useEffect saves the new value.
 *
 * Example: const [cases, setCases] = usePersistentState('cases', seedCases)
 */
export function usePersistentState<T>(key: string, getDefaultValue: () => T) {
  // Passing a function to useState means it only runs once, on the first render.
  const [value, setValue] = useState<T>(() => loadFromStorage(key, getDefaultValue))

  // Runs after every change to `value` and saves it.
  useEffect(() => {
    saveToStorage(key, value)
  }, [key, value])

  // Returned as a pair, just like useState: [currentValue, functionToChangeIt]
  return [value, setValue] as const
}
