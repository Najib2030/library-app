import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useReports(enabled = true) {
  const { data, loading, error } = useCollection("reports", enabled);
  const reports = useMemo(
    () =>
      [...data].sort((a, b) => {
        const ta = a.date?.toDate?.()?.getTime() || 0;
        const tb = b.date?.toDate?.()?.getTime() || 0;
        return tb - ta;
      }),
    [data]
  );
  return { reports, loading, error };
}