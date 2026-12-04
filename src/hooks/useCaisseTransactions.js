import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useCaisseTransactions() {
  const { data, loading, error } = useCollection("caisseTransactions");

  const transactions = useMemo(
    () =>
      [...data].sort((a, b) => {
        const ta = a.date?.toDate?.()?.getTime() || 0;
        const tb = b.date?.toDate?.()?.getTime() || 0;
        return tb - ta;
      }),
    [data]
  );

  return { transactions, loading, error };
}