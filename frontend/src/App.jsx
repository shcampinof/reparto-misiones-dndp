import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import LoginPage from "./pages/LoginPage";
import PortalPage from "./pages/PortalPage";

function ProtectedPortal() {
  const { token, profile, loadingProfile } = useAuth();
  if (loadingProfile)
    return <div className="screen-loader">Preparando el sistema...</div>;
  return token && profile ? (
    <PortalPage key={profile.accountId || profile.role} />
  ) : (
    <Navigate to="/" replace />
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route path="/portal" element={<ProtectedPortal />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
