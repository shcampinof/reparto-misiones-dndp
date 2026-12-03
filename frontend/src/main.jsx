import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { MsalProvider } from "@azure/msal-react";
import { initializeEntra } from "./auth/msalConfig";
import { configureTokenProvider } from "./auth/session";
import { apiAuthConfiguration } from "./api";
import "./styles.css";

const root = ReactDOM.createRoot(document.getElementById("root"));

async function start() {
  const { provider } = await apiAuthConfiguration();
  if (!["entra", "demo"].includes(provider))
    throw new Error("Configuración de acceso no válida");
  const entra =
    provider === "entra"
      ? await initializeEntra(import.meta.env, window.location.origin)
      : null;
  configureTokenProvider(entra ? entra.acquireToken : null);
  const application = (
    <HashRouter>
      <AuthProvider entra={entra}>
        <App />
      </AuthProvider>
    </HashRouter>
  );
  root.render(
    <React.StrictMode>
      {entra ? (
        <MsalProvider instance={entra.instance}>{application}</MsalProvider>
      ) : (
        application
      )}
    </React.StrictMode>,
  );
}

root.render(<div className="screen-loader">Preparando acceso a SIGIP...</div>);
start().catch((error) => {
  root.render(
    <main className="login-main">
      <section className="login-card">
        <h1>Acceso a SIGIP-DP</h1>
        <p role="alert">{error.message}</p>
        <button
          type="button"
          className="primary-demo"
          onClick={() => window.location.reload()}
        >
          Reintentar
        </button>
      </section>
    </main>,
  );
});
