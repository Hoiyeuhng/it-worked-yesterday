import { createServer } from "node:http";
const section = process.env.SECTION ?? "music";
const shelves = { music: ["Piano", "Flute"], art: ["Ink"] };
const server = createServer((req, res) => {
  const titles = shelves[section];
  res.writeHead(titles ? 200 : 404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ section, titles: titles ?? [] }));
});
server.listen(0, "127.0.0.1", async () => {
  try {
    const url = "http://127.0.0.1:" + server.address().port;
    const response = await fetch(url);
    console.log(response.status, JSON.stringify(await response.json()));
  } finally {
    server.close();
  }
});
