import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { setActiveRole, type Role } from "./api";
import { Catalog } from "./Catalog";
import { LangContext, type Lang } from "./i18n";
import "./styles.css";

function Lab() {
  const [lang, setLang] = useState<Lang>("id");
  const [role, setRole] = useState<Role>("CATALOG_EDITOR");
  return (
    <LangContext.Provider value={lang}>
      <header className="top">
        <div className="brand">
          <h1>InaBooth</h1>
          <span className="badge">AI Creative Studio</span>
        </div>
        <div className="row">
          <label style={{ flexDirection: "row", alignItems: "center", margin: 0 }}>
            Role
            <select
              value={role}
              onChange={(e) => {
                const next = e.target.value as Role;
                setRole(next);
                setActiveRole(next);
              }}
            >
              <option value="CATALOG_EDITOR">CATALOG_EDITOR</option>
              <option value="OWNER">OWNER (Approver)</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              const next = lang === "id" ? "en" : "id";
              document.documentElement.lang = next;
              setLang(next);
            }}
          >
            {lang === "id" ? "English" : "Bahasa Indonesia"}
          </button>
        </div>
      </header>
      <main>
        <p className="muted">
          {lang === "id"
            ? "Studio desain frame otomatis berbasis AI · Buat tema, pratinjau 300 DPI, dan publikasikan ke katalog InaBooth."
            : "AI-powered frame studio · Generate themes, 300 DPI previews, and publish to the InaBooth catalog."}
        </p>
        <Catalog roles={[role]} />
      </main>
    </LangContext.Provider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Lab />
  </StrictMode>,
);
