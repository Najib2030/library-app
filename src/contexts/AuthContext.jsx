import { createContext, useContext, useEffect, useState } from "react";
import {
  auth,
  db,
  doc,
  getDoc,
  signInWithEmailAndPassword,
  signOut as fbSignOut,
  onAuthStateChanged,
} from "../firebase/config.js";
import { SELLER_ROLE, SELLER_ROLE_ID } from "../utils/roles.js";

const AuthContext = createContext(null);

const EMAIL_DOMAIN = "@library.local";

function usernameToEmail(username) {
  return `${String(username).trim().toLowerCase()}${EMAIL_DOMAIN}`;
}

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    user: null,      // Firebase Auth user
    userDoc: null,   // Firestore users/{uid} document (null if missing)
    role: null,      // role document, or SELLER_ROLE, or null for main admin
    loading: true,   // true while we're determining the auth state
  });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setState({ user: null, userDoc: null, role: null, loading: false });
        return;
      }

      try {
        const userSnap = await getDoc(doc(db, "users", firebaseUser.uid));

        if (!userSnap.exists()) {
          // Auth user without a Firestore profile — leave signed in so the
          // app can show an error message and offer a logout button.
          setState({
            user: firebaseUser,
            userDoc: null,
            role: null,
            loading: false,
          });
          return;
        }

        const userDoc = { id: userSnap.id, ...userSnap.data() };

        // Main admin: no role doc — permissions are granted implicitly.
        if (userDoc.isMainAdmin === true) {
          setState({ user: firebaseUser, userDoc, role: null, loading: false });
          return;
        }

        // Seller: built-in role, no Firestore doc.
        if (userDoc.roleId === SELLER_ROLE_ID) {
          setState({
            user: firebaseUser,
            userDoc,
            role: SELLER_ROLE,
            loading: false,
          });
          return;
        }

        // Regular role: load the role document.
        if (!userDoc.roleId) {
          setState({ user: firebaseUser, userDoc, role: null, loading: false });
          return;
        }

        const roleSnap = await getDoc(doc(db, "roles", userDoc.roleId));
        const role = roleSnap.exists()
          ? { id: roleSnap.id, ...roleSnap.data() }
          : null;

        setState({ user: firebaseUser, userDoc, role, loading: false });
      } catch (err) {
        console.error("Auth init failed:", err);
        setState({
          user: firebaseUser,
          userDoc: null,
          role: null,
          loading: false,
        });
      }
    });

    return unsub;
  }, []);

  // ---------- Auth actions ----------
  const signIn = async (username, password) => {
    const email = usernameToEmail(username);
    await signInWithEmailAndPassword(auth, email, password);
    // onAuthStateChanged handles the rest.
  };

  const signOut = () => fbSignOut(auth);

  // ---------- Permission helpers ----------
  const isMainAdmin = state.userDoc?.isMainAdmin === true;

  const canAccess = (page) => {
    if (!state.user) return false;
    if (isMainAdmin) return true;
    if (state.role?.id === SELLER_ROLE_ID) return page === "pos";
    return state.role?.pages?.[page]?.access === true;
  };

  const can = (page, action) => {
    if (!state.user) return false;
    if (isMainAdmin) return true;
    if (state.role?.id === SELLER_ROLE_ID) {
      // Seller has full POS access; nothing else.
      return page === "pos";
    }
    return state.role?.pages?.[page]?.actions?.[action] === true;
  };

  // Field-level check — only for optional fields.
  // Required fields do NOT need canField; callers always render them when
  // they can perform the action on the page.
  const canField = (page, field, action) => {
    if (!state.user) return false;
    if (isMainAdmin) return true;
    if (state.role?.id === SELLER_ROLE_ID) return false;
    const perms = state.role?.pages?.[page]?.fields?.[field];
    if (!perms) return false;
    return perms[action] === true;
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        isMainAdmin,
        signIn,
        signOut,
        canAccess,
        can,
        canField,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}