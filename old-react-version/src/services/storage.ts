// Helpers for saving data in the browser's localStorage.
//
// localStorage is a small key–value store built into every browser.
// It only stores text, so we convert our data to text with JSON.stringify
// and back into objects with JSON.parse.
// Data stays there after a page refresh, until the user clears it.

// Every key we save starts with "ila:" (Intelligent Legal Assistance),
// so we can find and delete only our own keys.
const KEY_PREFIX = 'ila:'

// Reads a saved value. If nothing is saved yet, returns the default value instead.
export function loadFromStorage<T>(key: string, getDefaultValue: () => T): T {
  try {
    const savedText = window.localStorage.getItem(KEY_PREFIX + key)
    if (savedText !== null) {
      return JSON.parse(savedText)
    }
  } catch {
    // The saved text was broken or storage is blocked — use the default value.
  }
  return getDefaultValue()
}

// Saves a value under the given key.
export function saveToStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(KEY_PREFIX + key, JSON.stringify(value))
  } catch {
    // Storage is full or blocked. The app still works, but data won't survive a refresh.
  }
}

// Deletes everything this app has saved (used by "Reset demo data").
export function clearAllStorage(): void {
  const allKeys = Object.keys(window.localStorage)
  for (const key of allKeys) {
    if (key.startsWith(KEY_PREFIX)) {
      window.localStorage.removeItem(key)
    }
  }
}
