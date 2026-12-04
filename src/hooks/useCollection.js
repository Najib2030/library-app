import { useEffect, useState } from "react";
import { db, collection, onSnapshot } from "../firebase/config.js";

/**
 * Subscribe to a Firestore collection.
 * @param {string} name
 * @param {boolean} enabled  skip subscription when false (permission-gated UI)
 */
export function useCollection(name, enabled = true) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!enabled) {
      setData([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    const ref = collection(db, name);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        setData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setLoading(false);
      },
      (err) => {
        console.error(`useCollection(${name}) error:`, err);
        setError(err);
        setLoading(false);
      }
    );
    return unsub;
  }, [name, enabled]);

  return { data, loading, error };
}