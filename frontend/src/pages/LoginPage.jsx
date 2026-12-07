import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiDemoAccounts } from "../api";
import logoDefensoria from "../assets/logo-defensoria.png";
import { useAuth } from "../context/AuthContext";

const AREA_LABELS = {
  INVESTIGACION: "Investigación",
  VICTIMAS: "Víctimas",
};

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    token,
    profile,
    loadingProfile,
    institutional,
    loginDemo,
    loginInstitutional,
    authError,
    logout,
  } = useAuth();
  const [area, setArea] = useState("INVESTIGACION");
  const [accounts, setAccounts] = useState([]);
  const [unifiedMissions, setUnifiedMissions] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (token && profile) navigate("/portal", { replace: true });
  }, [token, profile, navigate]);

  useEffect(() => {
    if (institutional) return;
    apiDemoAccounts()
      .then((data) => {
        setAccounts(data.accounts || []);
        setUnifiedMissions(Boolean(data.unifiedMissions));
      })
      .catch((requestError) => setError(requestError.message));
  }, [institutional]);

  const visible = useMemo(
    () =>
      unifiedMissions
        ? accounts
        : accounts.filter(
            (account) => account.area === area || account.area === "AMBAS",
          ),
    [accounts, area, unifiedMissions],
  );

  useEffect(() => {
    setSelectedUserId((current) =>
      visible.some((account) => account.userId === current)
        ? current
        : visible[0]?.userId || "",
    );
  }, [visible]);

  async function enter() {
    if (!institutional && !selectedUserId) return;
    setBusy(true);
    setError("");
    try {
      if (institutional) {
        await loginInstitutional();
        return;
      }
      await loginDemo(selectedUserId);
      navigate("/portal");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  function selectArea(nextArea) {
    setArea(nextArea);
    setError("");
  }

  return (
    <div className="demo-login-shell">
      <header className="public-header">
        <div
          className="institutional-wordmark"
          aria-label="Defensoría del Pueblo de Colombia"
        >
          <img src={logoDefensoria} alt="Defensoría del Pueblo de Colombia" />
        </div>
        <div className="public-system-mark">
          <small>Sistema institucional</small>
          <strong className="product-mark">SIGIP-DP</strong>
        </div>
      </header>

      <main className="login-main">
        <section className="login-card" aria-labelledby="login-title">
          <div className="login-heading">
            <p className="eyebrow">Acceso institucional</p>
            <h1 id="login-title">Acceso a SIGIP-DP</h1>
            <p>Gestión investigativa y pericial de la Defensoría del Pueblo</p>
          </div>

          {!institutional && unifiedMissions === false && (
            <div
              className="area-tabs"
              role="tablist"
              aria-label="Seleccione el área de trabajo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={area === "INVESTIGACION"}
                className={area === "INVESTIGACION" ? "active" : ""}
                onClick={() => selectArea("INVESTIGACION")}
              >
                Investigación
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={area === "VICTIMAS"}
                className={area === "VICTIMAS" ? "active" : ""}
                onClick={() => selectArea("VICTIMAS")}
              >
                Víctimas
              </button>
            </div>
          )}

          <form
            className="demo-access-form"
            onSubmit={(event) => {
              event.preventDefault();
              enter();
            }}
          >
            {!institutional && (
              <>
                <label htmlFor="demo-role">Perfil de acceso</label>
                <select
                  id="demo-role"
                  value={selectedUserId}
                  onChange={(event) => setSelectedUserId(event.target.value)}
                  disabled={!visible.length || busy}
                  required
                >
                  {!visible.length && (
                    <option value="">Cargando roles...</option>
                  )}
                  {visible.map((account) => (
                    <option key={account.userId} value={account.userId}>
                      {account.roleLabel} ({account.fullName})
                    </option>
                  ))}
                </select>
                {unifiedMissions === false && (
                  <p className="field-help">
                    Seleccione el perfil con el que desea ingresar a{" "}
                    {AREA_LABELS[area]}.
                  </p>
                )}
              </>
            )}

            {(error || authError) && (
              <p className="form-error" role="alert">
                {error || authError}
              </p>
            )}

            <button
              className="primary-demo login-submit"
              type="submit"
              disabled={
                (!institutional && !selectedUserId) || busy || loadingProfile
              }
            >
              {busy || loadingProfile
                ? "Ingresando..."
                : institutional
                  ? "Ingresar con cuenta institucional"
                  : "Ingresar al portal"}
            </button>
          </form>

          <aside className="demo-access-note">
            <p>
              {institutional
                ? "Use su cuenta institucional. El acceso depende de los permisos asignados en SIGIP."
                : "Las opciones disponibles corresponden al perfil seleccionado."}
            </p>
            {institutional && authError && (
              <button type="button" onClick={logout}>
                Cambiar de cuenta
              </button>
            )}
          </aside>
        </section>
      </main>

      <footer className="public-footer">
        Defensoría del Pueblo de Colombia · SIGIP-DP
      </footer>
    </div>
  );
}
