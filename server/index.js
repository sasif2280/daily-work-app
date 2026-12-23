import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "./db.js";

const app = express();
const port = Number(process.env.PORT || 3001);
const isProduction = process.env.NODE_ENV === "production";
const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) throw new Error("JWT_SECRET is required");

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:5173",
  credentials: true
}));

function authRequired(req, res, next) {
  const token = req.cookies.session;
  if (!token) return res.status(401).json({ error: "Please sign in" });
  try {
    req.user = jwt.verify(token, jwtSecret);
    next();
  } catch {
    res.clearCookie("session");
    return res.status(401).json({ error: "Your session has expired" });
  }
}

async function adminRequired(req, res, next) {
  const result = await pool.query("SELECT role FROM users WHERE id = $1", [req.user.id]);
  if (result.rows[0]?.role !== "admin") {
    return res.status(403).json({ error: "Administrator access required" });
  }
  next();
}

app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

    const result = await pool.query(
      "SELECT id, name, email, password_hash, role FROM users WHERE email = $1",
      [email]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Incorrect email or password" });
    }

    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, jwtSecret, { expiresIn: "12h" });
    res.cookie("session", token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "none" : "lax",
      maxAge: 12 * 60 * 60 * 1000
    });
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    console.error("Login failed:", error);
    res.status(500).json({ error: "Unable to sign in right now" });
  }
});

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("session");
  res.json({ ok: true });
});

app.get("/api/auth/me", authRequired, async (req, res) => {
  const result = await pool.query(
    "SELECT id, name, email, role FROM users WHERE id = $1",
    [req.user.id]
  );
  const user = result.rows[0];
  if (!user) return res.status(401).json({ error: "User not found" });
  res.json({ user });
});

app.get("/api/work-entries", authRequired, async (req, res) => {
  const workDate = String(req.query.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
    return res.status(400).json({ error: "A valid date is required" });
  }
  const result = await pool.query(
    `SELECT id, work_date, summary, tasks, status
     FROM work_entries WHERE user_id = $1 AND work_date = $2`,
    [req.user.id, workDate]
  );
  res.json({ entry: result.rows[0] || null });
});

app.get("/api/work-entries/team", authRequired, async (req, res) => {
  const workDate = String(req.query.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
    return res.status(400).json({ error: "A valid date is required" });
  }
  const result = await pool.query(
    `SELECT e.id, e.summary, e.tasks, e.status, e.updated_at, u.name
     FROM work_entries e JOIN users u ON u.id = e.user_id
     WHERE e.work_date = $1
     ORDER BY e.updated_at DESC`,
    [workDate]
  );
  res.json({ entries: result.rows });
});

app.get("/api/work-entries/month", authRequired, async (req, res) => {
  const month = String(req.query.month || "");
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: "A valid month is required" });
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth = monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;

  const result = await pool.query(
    `SELECT id, work_date, summary, tasks, status, updated_at
     FROM work_entries
     WHERE user_id = $1
       AND work_date >= $2::date
       AND work_date < $3::date
     ORDER BY work_date DESC`,
    [req.user.id, `${month}-01`, `${nextMonth}-01`]
  );
  res.json({ entries: result.rows });
});

app.post("/api/work-entries", authRequired, async (req, res) => {
  const { workDate, summary, tasks = "", status = "In progress" } = req.body;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(workDate || ""))) {
    return res.status(400).json({ error: "A valid date is required" });
  }
  if (!String(summary || "").trim()) {
    return res.status(400).json({ error: "Work summary is required" });
  }
  if (!["In progress", "Completed", "Blocked"].includes(status)) {
    return res.status(400).json({ error: "Invalid work status" });
  }

  const result = await pool.query(
    `INSERT INTO work_entries (user_id, work_date, summary, tasks, status)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, work_date)
     DO UPDATE SET summary = EXCLUDED.summary, tasks = EXCLUDED.tasks,
                   status = EXCLUDED.status, updated_at = NOW()
     RETURNING id, work_date, summary, tasks, status`,
    [req.user.id, workDate, summary.trim(), tasks.trim(), status]
  );
  res.status(200).json({ entry: result.rows[0] });
});

app.get("/api/admin/users", authRequired, adminRequired, async (_req, res) => {
  const result = await pool.query(
    "SELECT id, name, email, role, created_at FROM users ORDER BY name"
  );
  res.json({ users: result.rows });
});

app.patch("/api/admin/users/:id/role", authRequired, adminRequired, async (req, res) => {
  const userId = Number(req.params.id);
  const role = req.body.role;
  if (!["admin", "user"].includes(role)) {
    return res.status(400).json({ error: "Role must be admin or user" });
  }

  if (role === "user") {
    const adminCount = await pool.query("SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin'");
    const target = await pool.query("SELECT role FROM users WHERE id = $1", [userId]);
    if (target.rows[0]?.role === "admin" && adminCount.rows[0].count <= 1) {
      return res.status(400).json({ error: "At least one administrator is required" });
    }
  }

  const result = await pool.query(
    `UPDATE users SET role = $1
     WHERE id = $2
     RETURNING id, name, email, role`,
    [role, userId]
  );
  if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
  res.json({ user: result.rows[0] });
});

app.get("/api/admin/work-entries", authRequired, adminRequired, async (req, res) => {
  const month = String(req.query.month || "");
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: "A valid month is required" });
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth = monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
  const params = [`${month}-01`, `${nextMonth}-01`];
  let userFilter = "";
  if (userId && Number.isInteger(userId)) {
    params.push(userId);
    userFilter = `AND e.user_id = $${params.length}`;
  }

  const result = await pool.query(
    `SELECT e.id, e.work_date, u.name AS employee_name, u.email,
            e.summary, e.tasks, e.status, e.updated_at
     FROM work_entries e
     JOIN users u ON u.id = e.user_id
     WHERE e.work_date >= $1::date
       AND e.work_date < $2::date
       ${userFilter}
     ORDER BY e.work_date DESC, u.name`,
    params
  );
  res.json({ entries: result.rows });
});

app.get("/api/admin/work-entries/export", authRequired, adminRequired, async (req, res) => {
  const month = String(req.query.month || "");
  const userId = req.query.userId ? Number(req.query.userId) : null;
  if (!/^\d{4}-\d{2}$/.test(month)) {
    return res.status(400).json({ error: "A valid month is required" });
  }

  const [year, monthNumber] = month.split("-").map(Number);
  const nextMonth = monthNumber === 12
    ? `${year + 1}-01`
    : `${year}-${String(monthNumber + 1).padStart(2, "0")}`;
  const params = [`${month}-01`, `${nextMonth}-01`];
  let userFilter = "";
  if (userId && Number.isInteger(userId)) {
    params.push(userId);
    userFilter = `AND e.user_id = $${params.length}`;
  }

  const result = await pool.query(
    `SELECT e.work_date, u.name AS employee_name, u.email,
            e.summary, e.tasks, e.status
     FROM work_entries e
     JOIN users u ON u.id = e.user_id
     WHERE e.work_date >= $1::date
       AND e.work_date < $2::date
       ${userFilter}
     ORDER BY e.work_date DESC, u.name`,
    params
  );

  const columns = ["work_date", "employee_name", "email", "summary", "tasks", "status"];
  const escapeCsv = (value) => {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const csvRows = [
    columns.map(escapeCsv).join(","),
    ...result.rows.map((row) => columns.map((column) => escapeCsv(row[column])).join(","))
  ];

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="work-log-${month}.csv"`);
  res.send(`\ufeff${csvRows.join("\r\n")}`);
});

if (isProduction) {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const dist = path.resolve(here, "..", "dist");
  app.use(express.static(dist));
  app.use((req, res, next) => {
    if (req.path.startsWith("/api")) return next();
    res.sendFile(path.join(dist, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "An unexpected server error occurred" });
});

app.listen(port, () => console.log(`Server listening on port ${port}`));
