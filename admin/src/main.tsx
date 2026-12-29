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
        <h1>InaBooth · Generator Lab</h1>
        <div className="row">
          <label>
            Role{" "}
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
        <p>
          {lang === "id"
            ? "Lingkungan latihan lokal. Draf tersimpan selama backend berjalan."
            : "Local workshop. Drafts are kept while the backend is running."}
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
