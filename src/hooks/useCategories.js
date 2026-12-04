import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useCategories() {
  const { data, loading, error } = useCollection("categories");

  const categories = useMemo(
    () =>
      [...data].sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", undefined, {
          sensitivity: "base",
        })
      ),
    [data]
  );

  return { categories, loading, error };
}