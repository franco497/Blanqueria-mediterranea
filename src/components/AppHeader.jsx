import { useAuth } from "../hooks/useAuth";

export function AppHeader() {
  const { signOut } = useAuth();

  return (
    <header className="app-header">
      <div>
        <p className="brand-small">Blanquería</p>
        <h2 className="brand-title">Mediterránea</h2>
      </div>
      <div className="header-actions">
        <button className="btn-outline btn-sm" onClick={signOut}>
          Salir
        </button>
      </div>
    </header>
  );
}