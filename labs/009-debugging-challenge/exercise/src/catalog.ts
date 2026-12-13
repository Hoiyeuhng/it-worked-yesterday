export interface Document {
  id: number;
  title: string;
  published: boolean;
}

export function lookup(rows: Document[], key: string) {
  return rows.find(row => Object.is(row.id, key));
}

export function list(rows: Document[], query: URLSearchParams) {
  const term = query.get("q") ?? "";
  const status = query.get("published");
  return rows.filter(row =>
    row.title.includes(term) &&
    (status === null || row.published === Boolean(status))
  );
}

async function fingerprint(row: Document) {
  const bytes = new TextEncoder().encode(row.title);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return { id: row.id, sha256: Buffer.from(hash).toString("hex") };
}

export async function manifest(rows: Document[]) {
  return rows.map(fingerprint);
}
