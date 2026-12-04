import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import RequireAuth from "./components/RequireAuth.jsx";
import RequirePage from "./components/RequirePage.jsx";
import AppLayout from "./components/AppLayout.jsx";
import Login from "./pages/Login.jsx";
import POS from "./pages/POS.jsx";

// Lazy-load every page that isn't needed at first paint.
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Users     = lazy(() => import("./pages/Users.jsx"));
const Settings  = lazy(() => import("./pages/Settings.jsx"));
const Storage   = lazy(() => import("./pages/Storage.jsx"));
const Clients   = lazy(() => import("./pages/Clients.jsx"));
const Buy       = lazy(() => import("./pages/Buy.jsx"));
const Caisse    = lazy(() => import("./pages/Caisse.jsx"));
const Reports   = lazy(() => import("./pages/Reports.jsx"));
const Depenses  = lazy(() => import("./pages/Depenses.jsx"));
const Alertes   = lazy(() => import("./pages/Alertes.jsx"));

function PageLoading() {
  return (
    <div className="loading-screen">
      <div className="spinner" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<RequireAuth />}>
            <Route
              path="/pos"
              element={
                <RequirePage page="pos">
                  <POS />
                </RequirePage>
              }
            />

            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<RequirePage page="dashboard"><Dashboard /></RequirePage>} />
              <Route path="/users"     element={<RequirePage page="users"><Users /></RequirePage>} />
              <Route path="/settings"  element={<RequirePage page="settings"><Settings /></RequirePage>} />
              <Route path="/storage"   element={<RequirePage page="storage"><Storage /></RequirePage>} />
              <Route path="/clients"   element={<RequirePage page="clients"><Clients /></RequirePage>} />
              <Route path="/buy"       element={<RequirePage page="buy"><Buy /></RequirePage>} />
              <Route path="/caisse"    element={<RequirePage page="caisse"><Caisse /></RequirePage>} />
              <Route path="/reports"   element={<RequirePage page="reports"><Reports /></RequirePage>} />
              <Route path="/depenses"  element={<RequirePage page="depenses"><Depenses /></RequirePage>} />
              <Route path="/alertes"   element={<RequirePage page="alertes"><Alertes /></RequirePage>} />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}