import { createServer } from "node:http";
import pg from "pg";
import { list, lookup, manifest, type Document } from "./catalog.js";

const pool = new pg.Pool({ connectionTimeoutMillis: 1500 });
const collection = process.env.COLLECTION ?? "public";
const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  function send(status: number, value: unknown) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  }
  if (req.method !== "GET") return send(405, { error: "Read only" });
  if (url.pathname === "/live") return send(200, { alive: true });
  if (url.pathname === "/info") return send(200, { collection });
  try {
    const { rows } = await pool.query<Document>(
      "SELECT id, title, published FROM documents WHERE collection = $1 ORDER BY id",
      [collection]
    );
    if (url.pathname === "/documents") return send(200, list(rows, url.searchParams));
    if (url.pathname === "/manifest") return send(200, await manifest(rows));
    const match = url.pathname.match(/^\/documents\/(\d+)$/);
    const item = match && lookup(rows, match[1]);
    return item ? send(200, item) : send(404, { error: "No such document" });
  } catch (error) {
    console.error("Archive read failed", error instanceof Error ? error.message : "Unknown error");
    send(503, { error: "Archive unavailable" });
  }
});
server.listen(Number(process.env.PORT ?? 8080), "0.0.0.0", () => {
  const address = server.address();
  if (address && typeof address !== "string") console.log("Listening on", address.port);
});
process.on("SIGTERM", () => server.close(() => pool.end()));
