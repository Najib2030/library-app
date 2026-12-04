import { db, doc, runTransaction } from "../firebase/config.js";

/**
 * Atomically increments the counter `counters/{name}` and returns the new value.
 * Offline-safe: Firestore queues the transaction and re-runs it on reconnect.
 *
 * @param {string} name  e.g. "products", "bills"
 * @returns {Promise<number>} the freshly allocated number (starts at 1)
 */
export async function nextId(name) {
  const ref = doc(db, "counters", name);

  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists() ? Number(snap.data().value ?? 0) : 0;
    const next = current + 1;
    tx.set(ref, { value: next }, { merge: true });
    return next;
  });
}