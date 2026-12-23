import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { currentMonth, formatWorkDate } from "../../utils/date.js";
import "./MonthlyLogPage.css";

export default function MonthlyLogPage() {
  const [month, setMonth] = useState(currentMonth());
  const [entries, setEntries] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setError("");
    api(`/api/work-entries/month?month=${month}`)
      .then((data) => setEntries(data.entries))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [month]);

  const monthLabel = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)) - 1,
    1
  ).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <section className="monthly-log">
      <div className="title-row">
        <div>
          <p className="eyebrow">MY WORK LOG</p>
          <h1>{monthLabel}</h1>
        </div>
        <label className="month-control">
          Month
          <input type="month" value={month} max={currentMonth()} onChange={(e) => setMonth(e.target.value)} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? (
        <p className="empty">Loading work log...</p>
      ) : entries.length === 0 ? (
        <div className="panel empty-state">
          <h2>No work entries</h2>
          <p>You have not recorded any work for {monthLabel}.</p>
        </div>
      ) : (
        <div className="panel log-list">
          {entries.map((entry) => (
            <article className="log-entry" key={entry.id}>
              <div className="log-date">
                <strong>{formatWorkDate(entry.work_date)}</strong>
                <span className={`status-badge ${entry.status.toLowerCase().replaceAll(" ", "-")}`}>{entry.status}</span>
              </div>
              <p className="log-summary">{entry.summary}</p>
              {entry.tasks && (
                <div className="log-tasks">
                  <span>Tasks completed</span>
                  <p>{entry.tasks}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
