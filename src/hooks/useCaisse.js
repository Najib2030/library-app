import { useEffect, useState } from "react";
import { db, doc, onSnapshot } from "../firebase/config.js";

export function useCaisse(enabled = true) {
  const [caisse, setCaisse] = useState(null);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setCaisse(null);
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, "caisse", "main"),
      (snap) => {
        setCaisse(snap.exists() ? { id: snap.id, ...snap.data() } : null);
        setLoading(false);
      },
      (err) => {
        console.error("useCaisse error:", err);
        setLoading(false);
      }
    );
    return unsub;
  }, [enabled]);

  return { caisse, loading };
}