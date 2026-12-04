import { useMemo } from "react";
import { useCollection } from "./useCollection.js";

export function useClients(enabled = true) {
  const { data, loading, error } = useCollection("clients", enabled);
  const clients = useMemo(
    () =>
      [...data].sort((a, b) =>
        (a.name || "").toLowerCase().localeCompare((b.name || "").toLowerCase())
      ),
    [data]
  );
  return { clients, loading, error };
}