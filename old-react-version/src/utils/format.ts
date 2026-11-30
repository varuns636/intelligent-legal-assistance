// Makes a unique id like "upd-lq2x8k3f9a" from the current time plus random letters.
export function createId(prefix: string): string {
  const timePart = Date.now().toString(36)
  const randomPart = Math.random().toString(36).slice(2, 7)
  return prefix + '-' + timePart + randomPart
}

// 482113 -> "470.8 KB"
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

// Joins CSS class names, skipping empty ones. Example: cn('a', false, 'b') -> 'a b'
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}
