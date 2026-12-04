/**
 * Format a number as Moroccan Dirham: "<value>.00 DH"
 * - Both AR and FR use the same numeric format (00.00).
 * - Returns "00.00 DH" for invalid input.
 *
 * @param {number|string} value
 * @returns {string}
 */
export function formatDH(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "00.00 DH";
  return `${n.toFixed(2)} DH`;
}