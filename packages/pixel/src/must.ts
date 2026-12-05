/**
 * Returns a value the surrounding code guarantees is present, such as an array item
 * at an index already known to be in range. Throws if that guarantee is ever broken.
 */
export function must<T>(value: T | undefined): T {
  if (value === undefined) {
    throw new Error('Internal error: a value that must exist is missing')
  }
  return value
}
