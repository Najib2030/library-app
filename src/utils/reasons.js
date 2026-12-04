/**
 * Render a stored reason from a caisse/depense doc.
 * Prefers {reasonKey, reasonParams}; falls back to a legacy `reason` string.
 */
export function renderReason(t, item) {
  if (item?.reasonKey) {
    return t(item.reasonKey, item.reasonParams || {});
  }
  return item?.reason || "—";
}