import { useReducer, useMemo } from "react";

const initialState = {
  lines: [],       // [{ productId, code, name, prixVente, image, quantite, tarifIndex, isTarifManual, _tariffs }]
  client: null,    // { id, name, ilMeDois, jeLuiDois, tariff } | null
  view: typeof localStorage !== "undefined"
    ? localStorage.getItem("pos-view") || "grid"
    : "grid",
  searchQuery: "",
  activeCategory: "all",
};

// Helper to get the price based on the tariff index
export function getPriceForTariff(product, tarifIndex) {
  const tariffs = [Number(product.prixVente), ...(product.additionalTarifs || []).map(Number)];
  const index = Math.max(1, Math.min(tarifIndex, tariffs.length));
  return {
    tarifIndex: index,
    prixVente: tariffs[index - 1]
  };
}

function getDefaultTarif(product, client) {
  const tariffs = [Number(product.prixVente), ...(product.additionalTarifs || []).map(Number)];
  const target = client?.tariff || 1;
  const finalIndex = Math.min(target, tariffs.length);
  return {
    tarifIndex: finalIndex,
    prixVente: tariffs[finalIndex - 1]
  };
}

function reducer(state, action) {
  switch (action.type) {
    case "ADD_PRODUCT": {
      const p = action.product;
      const existing = state.lines.find((l) => l.productId === p.id);
      
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((l) =>
            l.productId === p.id
              ? { ...l, quantite: l.quantite + 1 }
              : l
          ),
        };
      }
      
      const defaultT = getDefaultTarif(p, state.client);
      const tariffsArr = [Number(p.prixVente), ...(p.additionalTarifs || []).map(Number)];

      return {
        ...state,
        lines: [
          ...state.lines,
          {
            productId: p.id,
            code: p.code,
            name: p.name,
            prixVente: defaultT.prixVente,
            tarifIndex: defaultT.tarifIndex,
            isTarifManual: false,
            image: p.image || "",
            quantite: 1,
            _tariffs: tariffsArr, // Store the tariffs here so we don't need the full product later
          },
        ],
      };
    }
    case "SET_CLIENT": {
      const newClient = action.client;
      
      // Update prices of lines that haven't been manually changed
      const updatedLines = state.lines.map(line => {
        if (line.isTarifManual) return line;
        
        const tariffs = line._tariffs || [line.prixVente];
        const target = newClient?.tariff || 1;
        const finalIndex = Math.min(target, tariffs.length);
        
        return {
          ...line,
          prixVente: tariffs[finalIndex - 1],
          tarifIndex: finalIndex
        };
      });

      return { ...state, client: newClient, lines: updatedLines };
    }
    case "SET_TARIFF": {
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.productId === action.productId
            ? { ...l, prixVente: action.prixVente, tarifIndex: action.tarifIndex, isTarifManual: true }
            : l
        ),
      };
    }
    case "INCREMENT": {
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.productId === action.productId
            ? { ...l, quantite: l.quantite + 1 }
            : l
        ),
      };
    }
    case "DECREMENT": {
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.productId === action.productId && l.quantite > 1
            ? { ...l, quantite: l.quantite - 1 }
            : l
        ),
      };
    }
    case "SET_QUANTITY": {
      const qty = Math.max(1, Math.trunc(action.quantite) || 1);
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.productId === action.productId ? { ...l, quantite: qty } : l
        ),
      };
    }
    case "REMOVE_LINE": {
      return {
        ...state,
        lines: state.lines.filter((l) => l.productId !== action.productId),
      };
    }
    case "CLEAR": {
      return { ...state, lines: [], client: null };
    }
    case "SET_VIEW": {
      try {
        localStorage.setItem("pos-view", action.view);
      } catch {
        /* ignore */
      }
      return { ...state, view: action.view };
    }
    case "SET_SEARCH": {
      return { ...state, searchQuery: action.query };
    }
    case "SET_CATEGORY": {
      return { ...state, activeCategory: action.category };
    }
    case "RESET_AFTER_SALE": {
      return { ...state, lines: [], client: null, searchQuery: "" };
    }
    default:
      return state;
  }
}

export function usePosCart() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const total = useMemo(
    () =>
      state.lines.reduce(
        (s, l) => s + l.prixVente * l.quantite,
        0
      ),
    [state.lines]
  );

  const itemCount = useMemo(
    () => state.lines.reduce((s, l) => s + l.quantite, 0),
    [state.lines]
  );

  return { state, dispatch, total, itemCount };
}