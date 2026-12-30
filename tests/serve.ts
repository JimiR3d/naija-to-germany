// The site with its server and a database that lives in memory. For trying things out and for the browser tests.
// Usage: node tests/serve.ts [PORT] [--off]   (--off: as if no database were connected)
import { PGlite } from '@electric-sql/pglite';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { createApi, type Db } from '../api/index.ts';

const root = path.join(import.meta.dirname, '../public');
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain' };
export const GOOGLE_ID = 'test.apps.googleusercontent.com';

export async function testDatabase(): Promise<Db & { exec(sql: string): Promise<unknown> }> {
  const lite = new PGlite();
  await lite.exec(await readFile(path.join(import.meta.dirname, '../db/schema.sql'), 'utf8'));
  return { exec: (sql) => lite.exec(sql), query: async <T>(sql: string, values?: unknown[]) => ({ rows: (await lite.query<T>(sql, values as never[])).rows }) };
}
/** Stands in for Google: signs what Google would sign. */
export async function testGoogle() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'RS256', use: 'sig' };
  return {
    keys: createLocalJWKSet({ keys: [jwk] }),
    sign: (claims: Record<string, unknown>, audience = GOOGLE_ID, ends = '5m') => new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'test' }).setIssuer('https://accounts.google.com').setAudience(audience).setIssuedAt().setExpirationTime(ends).sign(privateKey),
  };
}

if (import.meta.main) {
  const port = Number(process.argv[2]) || 4173, off = process.argv.includes('--off');
  const google = await testGoogle();
  const api = createApi({ db: off ? undefined : await testDatabase(), googleId: GOOGLE_ID, owners: ['owner@gmail.com'], googleKeys: google.keys });
  createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${port}`);
    try {
      if (url.pathname === '/test/credential') { const claims = Object.fromEntries(url.searchParams); res.end(await google.sign({ ...claims, email_verified: claims.email_verified === 'true' }, GOOGLE_ID)); return; }
      if (url.pathname.startsWith('/api/')) {
        const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(chunk as Buffer);
        const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
        const answer = await api(new Request(url, { method: req.method ?? 'GET', headers, ...(chunks.length && { body: Buffer.concat(chunks) }) }));
        res.statusCode = answer.status; answer.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v); }); const set = answer.headers.getSetCookie(); if (set.length) res.setHeader('set-cookie', set);
        res.end(await answer.text()); return;
      }
      const file = path.join(root, url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname);
      if (!file.startsWith(root)) throw new Error('outside');
      const body = await readFile(file); res.setHeader('content-type', TYPES[path.extname(file)] ?? 'application/octet-stream'); res.end(body);
    } catch { res.statusCode = 404; res.end('Not found'); }
  }).listen(port, () => console.log(`http://localhost:${port}${off ? ' (no database)' : ''}`));
}
