// Waits for the given number of milliseconds.
// Used to imitate the time a real server would take to answer.
// Example: `await delay(500)` pauses for half a second.
export function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds))
}
