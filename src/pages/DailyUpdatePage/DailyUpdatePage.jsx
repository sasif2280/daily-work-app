import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { today } from "../../utils/date.js";
import "./DailyUpdatePage.css";

export default function DailyUpdatePage({ user }) {
  const [date, setDate] = useState(today());
  const [summary, setSummary] = useState("");
  const [tasks, setTasks] = useState("");
  const [status, setStatus] = useState("In progress");
  const [teamEntries, setTeamEntries] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadEntries(selectedDate = date) {
    const [mine, team] = await Promise.all([
      api(`/api/work-entries?date=${selectedDate}`),
      api(`/api/work-entries/team?date=${selectedDate}`)
    ]);
    if (mine.entry) {
      setSummary(mine.entry.summary || "");
      setTasks(mine.entry.tasks || "");
      setStatus(mine.entry.status || "In progress");
    } else {
      setSummary("");
      setTasks("");
      setStatus("In progress");
    }
    setTeamEntries(team.entries);
  }

  useEffect(() => {
    setMessage("");
    setError("");
    loadEntries(date).catch((err) => setError(err.message));
  }, [date]);

  async function save(event) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api("/api/work-entries", {
        method: "POST",
        body: JSON.stringify({ workDate: date, summary, tasks, status })
      });
      setMessage("Daily work saved.");
      await loadEntries(date);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="daily-update-page">
      <section className="title-row">
        <div>
          <p className="eyebrow">DAILY UPDATE</p>
          <h1>Good to see you, {user.name.split(" ")[0]}</h1>
        </div>
        <label className="date-control">
          Date
          <input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </label>
      </section>
      <section className="grid">
        <form className="panel work-form" onSubmit={save}>
          <h2>What did you work on?</h2>
          <label htmlFor="summary">Work summary</label>
          <textarea id="summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Briefly describe today's main progress..." required />
          <label htmlFor="tasks">Tasks completed</label>
          <textarea id="tasks" value={tasks} onChange={(e) => setTasks(e.target.value)} placeholder={"- Finished...\n- Reviewed...\n- Planned..."} />
          <label htmlFor="status">Status</label>
          <select id="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>In progress</option>
            <option>Completed</option>
            <option>Blocked</option>
          </select>
          {error && <p className="form-error" role="alert">{error}</p>}
          {message && <p className="form-success" role="status">{message}</p>}
          <button className="primary" type="submit">Save daily update</button>
        </form>
        <div className="panel team-panel">
          <div className="panel-heading">
            <h2>Team updates</h2>
            <span>{teamEntries.length} submitted</span>
          </div>
          {teamEntries.length === 0 ? (
            <p className="empty">No updates have been submitted for this date.</p>
          ) : teamEntries.map((entry) => (
            <article className="team-entry" key={entry.id}>
              <div className={`avatar ${entry.status === "Completed" ? "complete" : ""}`}>{entry.name.charAt(0)}</div>
              <div>
                <div className="entry-meta"><strong>{entry.name}</strong><span>{entry.status}</span></div>
                <p>{entry.summary}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
