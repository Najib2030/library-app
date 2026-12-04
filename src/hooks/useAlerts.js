import { useMemo } from "react";
import { useProducts } from "./useProducts.js";

/**
 * Derived alerts: products whose current quantity is at or below the
 * alert threshold. Sorted by largest deficit first.
 *
 * Each item adds:
 *   deficit:  quantiteAlerte - quantite
 *   severity: "below" (quantite < quantiteAlerte) | "at" (equal)
 */
export function useAlerts(enabled = true) {
  const { products, loading, error } = useProducts(enabled);

  const alerts = useMemo(() => {
    if (!enabled) return [];
    return products
      .filter((p) => {
        const q = Number(p.quantite);
        const a = Number(p.quantiteAlerte);
        return Number.isFinite(q) && Number.isFinite(a) && q <= a;
      })
      .map((p) => {
        const q = Number(p.quantite);
        const a = Number(p.quantiteAlerte);
        return {
          ...p,
          deficit: a - q,
          severity: q === a ? "at" : "below",
        };
      })
      .sort((a, b) => b.deficit - a.deficit);
  }, [products, enabled]);

  return { alerts, loading, error };
}