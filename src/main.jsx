import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n.js";
import { LangProvider } from "./contexts/LangContext.jsx";
import { AuthProvider } from "./contexts/AuthContext.jsx";
import { ToastProvider } from "./contexts/ToastContext.jsx";
import App from "./App.jsx";
import "./index.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <LangProvider>
      <AuthProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </AuthProvider>
    </LangProvider>
  </StrictMode>
);