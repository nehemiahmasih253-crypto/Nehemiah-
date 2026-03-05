import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("prompts.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS prompts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    system_instruction TEXT,
    user_prompt TEXT NOT NULL,
    variables TEXT, -- JSON string of variable names
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS executions (
    id TEXT PRIMARY KEY,
    prompt_id TEXT,
    input_variables TEXT, -- JSON string of variable values used
    output TEXT,
    model TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(prompt_id) REFERENCES prompts(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/prompts", (req, res) => {
    const prompts = db.prepare("SELECT * FROM prompts ORDER BY updated_at DESC").all();
    res.json(prompts.map(p => ({
      ...p,
      variables: JSON.parse(p.variables || "[]")
    })));
  });

  app.post("/api/prompts", (req, res) => {
    const { id, title, system_instruction, user_prompt, variables } = req.body;
    const stmt = db.prepare(`
      INSERT INTO prompts (id, title, system_instruction, user_prompt, variables, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(id) DO UPDATE SET
        title = excluded.title,
        system_instruction = excluded.system_instruction,
        user_prompt = excluded.user_prompt,
        variables = excluded.variables,
        updated_at = CURRENT_TIMESTAMP
    `);
    stmt.run(id, title, system_instruction, user_prompt, JSON.stringify(variables));
    res.json({ success: true });
  });

  app.delete("/api/prompts/:id", (req, res) => {
    db.prepare("DELETE FROM prompts WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });

  app.get("/api/executions/:promptId", (req, res) => {
    const executions = db.prepare("SELECT * FROM executions WHERE prompt_id = ? ORDER BY created_at DESC").all(req.params.promptId);
    res.json(executions.map(e => ({
      ...e,
      input_variables: JSON.parse(e.input_variables || "{}")
    })));
  });

  app.post("/api/executions", (req, res) => {
    const { id, prompt_id, input_variables, output, model } = req.body;
    const stmt = db.prepare(`
      INSERT INTO executions (id, prompt_id, input_variables, output, model)
      VALUES (?, ?, ?, ?, ?)
    `);
    stmt.run(id, prompt_id, JSON.stringify(input_variables), output, model);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
