import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { currentMonth, formatWorkDate } from "../../utils/date.js";
import "./AdminPage.css";

export default function AdminPage() {
  const [month, setMonth] = useState(currentMonth());
  const [userId, setUserId] = useState("");
  const [users, setUsers] = useState([]);
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadAdminData(selectedMonth = month, selectedUser = userId) {
    setLoading(true);
    setError("");
    try {
      const userQuery = await api("/api/admin/users");
      setUsers(userQuery.users);
      const entryQuery = await api(
        `/api/admin/work-entries?month=${selectedMonth}${selectedUser ? `&userId=${selectedUser}` : ""}`
      );
      setEntries(entryQuery.entries);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData(month, userId);
  }, [month, userId]);

  async function changeRole(user, role) {
    setError("");
    setMessage("");
    try {
      await api(`/api/admin/users/${user.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role })
      });
      setMessage(`${user.name} is now ${role === "admin" ? "an administrator" : "a standard user"}.`);
      await loadAdminData();
    } catch (err) {
      setError(err.message);
    }
  }

  async function downloadExcel() {
    setError("");
    try {
      const params = new URLSearchParams({ month });
      if (userId) params.set("userId", userId);
      const response = await fetch(`/api/admin/work-entries/export?${params}`, { credentials: "include" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Unable to download work log");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `work-log-${month}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="admin-page">
      <div className="title-row">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h1>Team work log</h1>
        </div>
        <button className="primary export-button" onClick={downloadExcel}>Download Excel CSV</button>
      </div>

      <div className="admin-filters">
        <label>
          Month
          <input type="month" value={month} max={currentMonth()} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <label>
          Person
          <select value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">All people</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>{user.name}</option>
            ))}
          </select>
        </label>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}

      <div className="admin-grid">
        <div className="panel admin-log">
          <div className="panel-heading">
            <h2>Work entries</h2>
            <span>{entries.length} submitted</span>
          </div>
          {loading ? (
            <p className="empty">Loading work log...</p>
          ) : entries.length === 0 ? (
            <p className="empty">No work entries found for this selection.</p>
          ) : entries.map((entry) => (
            <article className="admin-entry" key={entry.id}>
              <div className="admin-entry-heading">
                <div>
                  <strong>{entry.employee_name}</strong>
                  <span>{formatWorkDate(entry.work_date)}</span>
                </div>
                <span className={`status-badge ${entry.status.toLowerCase().replaceAll(" ", "-")}`}>{entry.status}</span>
              </div>
              <p>{entry.summary}</p>
              {entry.tasks && <div className="admin-tasks"><span>Tasks completed</span><p>{entry.tasks}</p></div>}
            </article>
          ))}
        </div>

        <div className="panel user-management">
          <h2>User access</h2>
          {users.map((user) => (
            <div className="user-row" key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
              <select
                aria-label={`Role for ${user.name}`}
                value={user.role}
                onChange={(e) => changeRole(user, e.target.value)}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
