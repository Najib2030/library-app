import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useBills(enabled = true) {
  const { data, loading, error } = useCollection("bills", enabled);
  const bills = useMemo(
    () =>
      [...data].sort(
        (a, b) => (Number(b.seq) || 0) - (Number(a.seq) || 0)
      ),
    [data]
  );
  return { bills, loading, error };
}