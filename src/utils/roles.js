// ==========================================================
// Built-in role definitions, page keys, optional-field map
// ==========================================================

export const SELLER_ROLE = {
  id: "seller",
  name: "Seller",
  isBuiltin: true,
  pages: {
    pos: {
      access: true,
      actions: { read: true, create: true, edit: true, delete: true },
      fields: {},
    },
  },
};

export const SELLER_ROLE_ID = "seller";

export const PAGE_KEYS = [
  "dashboard",
  "users",
  "storage",
  "clients",
  "buy",
  "pos",
  "reports",
  "depenses",
  "alertes",
  "caisse",
  "settings",
];

// Optional fields per page — those are the ONLY fields whose visibility
// is role-configurable. Required fields are always visible for anyone
// with the matching action.
export const OPTIONAL_FIELDS = {
  storage: ["prixAchat"],
  clients: ["ice"],
  pos: ["createClient"], // POS: allow creating clients from POS
};

// For some optional fields only a subset of actions makes sense
// (e.g. "createClient" is a capability → "create" only).
export const FIELD_ACTIONS = {
  prixAchat: ["view", "create", "edit"],
  ice: ["view", "create", "edit"],
  createClient: ["create"],
};

const DEFAULT_FIELD_ACTIONS = ["view", "create", "edit"];

export function buildEmptyRolePages() {
  const pages = {};
  for (const key of PAGE_KEYS) {
    pages[key] = {
      access: false,
      actions: { read: false, create: false, edit: false, delete: false },
      fields: {},
    };
    for (const field of OPTIONAL_FIELDS[key] || []) {
      const actions = FIELD_ACTIONS[field] || DEFAULT_FIELD_ACTIONS;
      pages[key].fields[field] = {};
      for (const action of actions) {
        pages[key].fields[field][action] = false;
      }
    }
  }
  return pages;
}

export function normalizeRolePages(pagesInput = {}) {
  const out = buildEmptyRolePages();
  for (const key of PAGE_KEYS) {
    const src = pagesInput[key];
    if (!src) continue;
    out[key].access = src.access === true;
    for (const action of ["read", "create", "edit", "delete"]) {
      out[key].actions[action] = src.actions?.[action] === true;
    }
    for (const field of OPTIONAL_FIELDS[key] || []) {
      const actions = FIELD_ACTIONS[field] || DEFAULT_FIELD_ACTIONS;
      for (const action of actions) {
        out[key].fields[field][action] =
          src.fields?.[field]?.[action] === true;
      }
    }
  }
  return out;
}