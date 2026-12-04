import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useDepenses(enabled = true) {
  const { data, loading, error } = useCollection("depenses", enabled);
  const depenses = useMemo(
    () =>
      [...data].sort((a, b) => {
        const ta = a.date?.toDate?.()?.getTime() || 0;
        const tb = b.date?.toDate?.()?.getTime() || 0;
        return tb - ta;
      }),
    [data]
  );
  return { depenses, loading, error };
}