/**
 * Placar ao vivo. Quem tem o link lê; só quem tem o segredo escreve.
 * GET devolve a mesa (204 se `v` já é a versão atual), PUT cria ou atualiza, DELETE encerra.
 */

interface Statement {
  bind(...values: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number } }>;
}
interface Context {
  request: Request;
  env: { DB: { prepare(sql: string): Statement } };
  params: { id: string };
}

const MAX_BYTES = 60_000;
const KEEP_MS = 48 * 60 * 60 * 1000;
const ID = /^[a-z0-9]{12}$/;
const SECRET = /^Bearer ([a-z0-9]{32})$/;

const reply = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

async function ownerOf(request: Request) {
  const secret = SECRET.exec(request.headers.get('authorization') ?? '')?.[1];
  if (!secret) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function isTable(text: string) {
  try {
    const data = JSON.parse(text);
    return Array.isArray(data?.config?.seats) && Array.isArray(data?.rounds);
  } catch {
    return false;
  }
}

export async function onRequestGet({ request, env, params }: Context) {
  if (!ID.test(params.id)) return reply(404);
  const row = await env.DB.prepare('SELECT data, updated FROM mesas WHERE id = ? AND updated > ?')
    .bind(params.id, Date.now() - KEEP_MS)
    .first<{ data: string; updated: number }>();
  if (!row) return reply(404);
  if (new URL(request.url).searchParams.get('v') === String(row.updated)) return reply(204);
  return reply(200, { version: row.updated, table: JSON.parse(row.data) });
}

export async function onRequestPut({ request, env, params }: Context) {
  const owner = await ownerOf(request);
  if (!owner || !ID.test(params.id)) return reply(403);
  const data = await request.text();
  if (data.length > MAX_BYTES) return reply(413);
  if (!isTable(data)) return reply(400);

  const now = Date.now();
  const { meta } = await env.DB.prepare(
    `INSERT INTO mesas (id, owner, data, updated) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (id) DO UPDATE SET data = ?3, updated = MAX(?4, updated + 1) WHERE owner = ?2`,
  )
    .bind(params.id, owner, data, now)
    .run();
  if (!meta.changes) return reply(403);
  // De vez em quando, limpa as mesas esquecidas.
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM mesas WHERE updated < ?').bind(now - KEEP_MS).run();
  return reply(204);
}

export async function onRequestDelete({ request, env, params }: Context) {
  const owner = await ownerOf(request);
  if (!owner) return reply(403);
  await env.DB.prepare('DELETE FROM mesas WHERE id = ? AND owner = ?').bind(params.id, owner).run();
  return reply(204);
}
