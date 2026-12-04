import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useProducts(enabled = true) {
  const { data, loading, error } = useCollection("products", enabled);
  const products = useMemo(
    () =>
      [...data].sort(
        (a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0)
      ),
    [data]
  );
  return { products, loading, error };
}