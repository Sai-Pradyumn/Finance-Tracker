/**
 * Escapes regex metacharacters in user-supplied strings before they are
 * embedded in a RegExp or a Mongo $regex filter. Prevents ReDoS and
 * unintended pattern matching.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
