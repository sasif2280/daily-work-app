import { useEffect, useState } from "react";
import { api } from "./api.js";
import LoginPage from "./pages/LoginPage/LoginPage.jsx";
import DailyUpdatePage from "./pages/DailyUpdatePage/DailyUpdatePage.jsx";
import MonthlyLogPage from "./pages/MonthlyLogPage/MonthlyLogPage.jsx";
import AdminPage from "./pages/AdminPage/AdminPage.jsx";
import "./App.css";

function Dashboard({ user, onLogout }) {
  const [page, setPage] = useState("daily");

  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    onLogout();
  }

  return (
    <div className="app-shell">
      <header>
        <div className="header-brand">
          <div className="brand-mark small" aria-hidden="true">D</div>
          <strong>Daily Work</strong>
        </div>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={page === "daily" ? "active" : ""} onClick={() => setPage("daily")}>
            Daily update
          </button>
          <button className={page === "monthly" ? "active" : ""} onClick={() => setPage("monthly")}>
            My work log
          </button>
          {user.role === "admin" && (
            <button className={page === "admin" ? "active" : ""} onClick={() => setPage("admin")}>
              Administration
            </button>
          )}
        </nav>
        <div className="profile">
          <span>{user.name}</span>
          <button className="text-button" onClick={logout}>Sign out</button>
        </div>
      </header>
      <main className="dashboard">
        {page === "admin" && user.role === "admin"
          ? <AdminPage />
          : page === "monthly"
            ? <MonthlyLogPage />
            : <DailyUpdatePage user={user} />}
      </main>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    api("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  if (checking) return <main className="loading">Loading...</main>;
  return user
    ? <Dashboard user={user} onLogout={() => setUser(null)} />
    : <LoginPage onLogin={setUser} />;
}
