import "dotenv/config";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";

const passwordHash = await bcrypt.hash("ChangeMe123!", 12);
const users = [
  ["Alex Morgan", "alex@example.com"],
  ["Aisha Khan", "aisha@example.com"],
  ["Daniel Kim", "daniel@example.com"],
  ["Jordan Lee", "jordan@example.com"],
  ["Priya Shah", "priya@example.com"]
];

try {
  for (let index = 0; index < users.length; index += 1) {
    const [name, email] = users[index];
    const role = index === 0 ? "admin" : "user";
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [name, email, passwordHash, role]
    );
  }
  await pool.query("UPDATE users SET role = 'admin' WHERE email = 'alex@example.com'");
  console.log(`Seed complete. Default password: ChangeMe123!`);
} finally {
  await pool.end();
}
