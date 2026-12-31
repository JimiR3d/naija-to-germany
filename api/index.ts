import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import pg from 'pg';

/** The whole server: optional accounts, a private copy of each person's progress, and visit totals. */

export interface Db { query<T>(text: string, values?: unknown[]): Promise<{ rows: T[] }> }
export interface Setup {
  /** Without a database the site still works. Accounts, the online count and messages stay hidden. */
  db: Db | undefined;
  googleId: string | undefined;
  /** Google addresses that may open the site numbers. */
  owners: readonly string[];
  googleKeys: JWTVerifyGetKey;
  now?: () => number;
}
interface Session { person: string; name: string; owner: boolean; updates: boolean }
type Json = Record<string, unknown>;

const KEYS = ['me-v1', 'study-v1', 'cards-v1', 'mock-v1', 'steps-v1', 'docs-v1', 'reminders-v1'];
const PAGES = ['index', 'study', 'cards', 'test', 'timeline', 'notes', 'about', 'questions'];
const MESSAGE_KINDS = ['question', 'news', 'mistake', 'other'];
const DAY = 86_400;
const SESSION_DAYS = 90;
const OWNER_SESSION_DAYS = 7;
const LOGINS_A_DAY = 60;      // many phones in Nigeria share one address, so this cannot be small
const MESSAGES_A_DAY = 15;
const SOURCES_A_DAY = 200;
const PINGS_A_MINUTE = 600;
const BODY_MAX = 700_000;
const BOT = /bot|crawl|spider|headless|lighthouse|preview|monitor|curl|python/i;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
// The free database sleeps after five quiet minutes and may be awake for about 400 hours a month.
// Visits may keep it awake for at most this share of the time. In between they wait in memory.
const HOUR = 3_600_000;
const FALLS_ASLEEP = 300_000;
const AWAKE_SHARE = 0.4;
const HERE_FOR = 100_000;
const HERE_MAX = 5000;
const TODAY = `(now() at time zone 'Africa/Lagos')::date`;

class Refusal extends Error {
  readonly status: number;
  readonly extra: Json;
  constructor(status: number, message: string, extra: Json = {}) { super(message); this.status = status; this.extra = extra; }
}

const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.replaceAll('\0', '').trim().slice(0, max) : '');
const cookie = (name: string, value: string, seconds: number) => `__Host-${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const readCookie = (request: Request, name: string) => new RegExp(`(?:^|;\\s*)__Host-${name}=([\\w-]+)`).exec(request.headers.get('cookie') ?? '')?.[1];
const addressOf = (request: Request) => request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';

function reply(body: Json, status = 200, cookies: string[] = []): Response {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const value of cookies) headers.append('set-cookie', value);
  return new Response(JSON.stringify(body), { status, headers });
}

async function readBody(request: Request): Promise<Json> {
  const raw = await request.text();
  if (raw.length > BODY_MAX) throw new Refusal(413, 'Too large');
  try {
    const body: unknown = JSON.parse(raw || '{}');
    if (body && typeof body === 'object' && !Array.isArray(body)) return body as Json;
  } catch { /* answered below */ }
  throw new Refusal(400, 'Not readable');
}

export function createApi({ db, googleId, owners, googleKeys, now = Date.now }: Setup): (request: Request) => Promise<Response> {
  const pings = new Map<string, number>();
  let pingMinute = 0;
  /** Pages that are open now, by the random number each one made up. */
  const here = new Map<string, number>();
  /** Visit totals that are not in the database yet: [day, kind, name] as text, and how many. */
  let waiting = new Map<string, number>();
  let sources = { day: '', names: new Set<string>() };
  let cleaned = '';
  const started = now();
  let awake = 0;
  let written = 0;

  const today = () => new Date(now() + HOUR).toISOString().slice(0, 10);      // Lagos is always one hour ahead of UTC
  function online(): number {
    for (const [id, seen] of here) if (seen < now() - HERE_FOR) here.delete(id);
    return here.size;
  }

  async function sessionOf(request: Request, on: Db): Promise<Session | undefined> {
    const token = readCookie(request, 'session');
    if (!token) return undefined;
    const { rows } = await on.query<Session>(
      'select s.person, p.name, s.owner, p.email is not null as updates from guide.sessions s join guide.people p on p.id = s.person where s.token_hash = $1 and s.ends > now()', [hash(token)]);
    return rows[0];
  }
  async function must(request: Request, on: Db): Promise<Session> {
    const session = await sessionOf(request, on);
    if (!session) throw new Refusal(401, 'Sign in first');
    return session;
  }

  /** Counts tries per network address and day, without keeping the address. */
  async function limit(request: Request, on: Db, what: string, most: number): Promise<void> {
    await on.query(`insert into guide.salts (day, salt) values (${TODAY}, $1) on conflict do nothing`, [randomBytes(16).toString('hex')]);
    const { rows } = await on.query<{ n: number }>(
      `insert into guide.tries (day, who) select day, encode(sha256(convert_to(salt || $1, 'UTF8')), 'hex') from guide.salts where day = ${TODAY}
       on conflict (day, who) do update set n = guide.tries.n + 1 returning n`, [`${what} ${addressOf(request)}`]);
    if ((rows[0]?.n ?? 0) > most) throw new Refusal(429, 'Too many tries today');
  }

  const count = (kind: string, name: string) => { const key = JSON.stringify([today(), kind, name]); waiting.set(key, (waiting.get(key) ?? 0) + 1); };

  async function write(on: Db, evenIfAsleep = false): Promise<void> {
    if (!waiting.size) return;
    const at = now(), cost = Math.min(FALLS_ASLEEP, at - written);
    if (!evenIfAsleep && (awake + cost) / (at - started + HOUR) > AWAKE_SHARE) return;
    awake += cost; written = at;
    const taken = waiting; waiting = new Map();
    const rows = [...taken].map(([key, n]) => [...JSON.parse(key) as [string, string, string], n] as const);
    try {
      await on.query(`insert into guide.daily (day, kind, name, n) select * from unnest($1::date[], $2::text[], $3::text[], $4::int[]) order by 1, 2, 3
        on conflict (day, kind, name) do update set n = guide.daily.n + excluded.n`, [rows.map((r) => r[0]), rows.map((r) => r[1]), rows.map((r) => r[2]), rows.map((r) => r[3])]);
    } catch (error) {
      for (const [key, n] of taken) waiting.set(key, (waiting.get(key) ?? 0) + n);
      throw error;
    }
    if (cleaned !== today()) { cleaned = today(); await cleanUp(on); }
  }

  /** The name of the site or the tag in the link that brought someone here. Everything after the name is dropped. */
  function sourceOf(value: unknown): string {
    const name = text(value, 80).toLowerCase().replace(/^www\./, '');
    if (!name) return 'direct';
    if (sources.day !== today()) sources = { day: today(), names: new Set() };
    if (!/^[a-z0-9][a-z0-9.-]*$/.test(name) || (!sources.names.has(name) && sources.names.size >= SOURCES_A_DAY)) return 'other';
    sources.names.add(name);
    return name;
  }

  async function ping(request: Request, on: Db): Promise<Response> {
    const body = await readBody(request);
    const id = typeof body.id === 'string' && UUID.test(body.id) ? body.id : undefined;
    if (body.bye === true) {
      if (id) here.delete(id);
      await write(on);
      return reply({});
    }
    const minute = Math.floor(now() / 60_000);
    if (minute !== pingMinute) { pings.clear(); pingMinute = minute; }
    const from = addressOf(request);
    const n = (pings.get(from) ?? 0) + 1;
    pings.set(from, n);
    const agent = request.headers.get('user-agent') ?? '';
    const session = body.first === true ? await sessionOf(request, on) : undefined;
    // The owner's own phones and laptops, and automatic tests, are not visitors.
    if (!BOT.test(agent) && n <= PINGS_A_MINUTE && body.mine !== true && !session?.owner) {
      if (id && (here.has(id) || here.size < HERE_MAX)) here.set(id, now());
      if (body.first === true && typeof body.page === 'string' && PAGES.includes(body.page)) {
        count('page', body.page);
        if (body.visitor === 'new' || body.visitor === 'back') {
          const country = request.headers.get('x-vercel-ip-country') ?? '';
          count('visitor', body.visitor); count('from', sourceOf(body.from)); count('device', /mobi|android/i.test(agent) ? 'phone' : 'computer');
          count('country', /^[A-Z]{2}$/.test(country) ? country : 'unknown');
        }
      }
      if (typeof body.subject === 'string' && /^[a-z]{2,12}$/.test(body.subject)) count('subject', body.subject);
      if (typeof body.stage === 'number' && [0, 1, 2, 3, 4, 5].includes(body.stage)) count('stage', String(body.stage));
    }
    await write(on);
    return reply({ on: true, online: online(), ...(body.first === true && { google: googleId ?? null, me: session ? { id: session.person, name: session.name, owner: session.owner, updates: session.updates } : null }) });
  }

  async function cleanUp(on: Db): Promise<void> {
    await on.query('delete from guide.sessions where ends < now()');
    await on.query(`delete from guide.salts where day < ${TODAY}`);
    await on.query(`delete from guide.tries where day < ${TODAY}`);
  }

  /** What Google signed when somebody pressed its button here a moment ago. The address is empty unless Google checked it. */
  async function fromGoogle(request: Request, on: Db, body: Json): Promise<{ id: string; name: string; email: string; owner: boolean }> {
    if (!googleId) throw new Refusal(404, 'Accounts are off');
    await limit(request, on, 'login', LOGINS_A_DAY);
    const nonce = readCookie(request, 'nonce');
    if (!nonce) throw new Refusal(400, 'Try again');
    // https://developers.google.com/identity/gsi/web/guides/verify-google-id-token
    const claims = await jwtVerify(text(body.credential, 5000), googleKeys, { audience: googleId, issuer: ['https://accounts.google.com', 'accounts.google.com'], algorithms: ['RS256'], requiredClaims: ['sub', 'exp'] })
      .then((result) => result.payload, () => { throw new Refusal(401, 'Google did not confirm this sign-in'); });
    if (claims.nonce !== nonce || !claims.sub) throw new Refusal(401, 'Google did not confirm this sign-in');
    const email = claims.email_verified === true ? text(claims.email, 320).toLowerCase() : '';
    return { id: claims.sub, name: text(claims.given_name, 40), email, owner: (Boolean(claims.hd) || email.endsWith('@gmail.com')) && owners.includes(email) };
  }

  /** Keeps the address of somebody who asked for updates. False if the Google account is not the one this person signed in with. */
  async function subscribe(on: Db, person: string, google: { id: string; email: string }): Promise<boolean> {
    if (!google.email) return false;
    const { rows } = await on.query(`update guide.people set email = $3, email_since = coalesce(email_since, ${TODAY}) where id = $1 and google_id = $2 returning id`, [person, google.id, google.email]);
    return rows.length === 1;
  }

  async function login(request: Request, on: Db): Promise<Response> {
    const body = await readBody(request);
    const google = await fromGoogle(request, on, body);
    const { owner } = google;
    const { rows } = await on.query<{ id: string; name: string; updates: boolean }>(
      `insert into guide.people (google_id, name) values ($1, $2) on conflict (google_id) do update set name = excluded.name returning id, name, email is not null as updates`, [google.id, google.name]);
    const person = rows[0];
    if (!person) throw new Refusal(500, 'Not saved');
    if (body.updates === true) person.updates = (await subscribe(on, person.id, google)) || person.updates;
    const token = randomBytes(32).toString('base64url');
    const days = owner ? OWNER_SESSION_DAYS : SESSION_DAYS;
    await on.query(`insert into guide.sessions (token_hash, person, owner, ends) values ($1, $2, $3, now() + make_interval(days => $4))`, [hash(token), person.id, owner, days]);
    return reply({ me: { ...person, owner } }, 200, [cookie('session', token, days * DAY), cookie('nonce', '', 0)]);
  }

  async function save(request: Request, on: Db): Promise<Response> {
    const { person } = await must(request, on);
    const { key, value, rev } = await readBody(request);
    if (typeof key !== 'string' || !KEYS.includes(key) || value === null || typeof value !== 'object' || typeof rev !== 'number') throw new Refusal(400, 'Not readable');
    // Only replaces the version this browser last saw. Otherwise the browser gets the newer one and joins the two.
    const { rows } = await on.query<{ rev: string }>(
      `insert into guide.saves as s (person, key, value) values ($1, $2, $3::jsonb)
       on conflict (person, key) do update set value = excluded.value, rev = nextval('guide.save_rev') where s.rev = $4 returning s.rev`, [person, key, JSON.stringify(value), rev]);
    if (rows[0]) return reply({ rev: Number(rows[0].rev) });
    const { rows: newer } = await on.query<{ value: unknown; rev: string }>('select value, rev from guide.saves where person = $1 and key = $2', [person, key]);
    throw new Refusal(409, 'Changed on another phone', { value: newer[0]?.value ?? null, rev: Number(newer[0]?.rev ?? 0) });
  }

  async function numbers(request: Request, on: Db, url: URL): Promise<Response> {
    const session = await must(request, on);
    if (!session.owner) throw new Refusal(403, 'Only for the owner');
    await write(on, true);
    const days = [7, 30, 90].find((d) => String(d) === url.searchParams.get('days')) ?? 30;
    const since = `day > ${TODAY} - ${days}`;
    const others = 'from guide.people p where p.id <> $1 and not exists (select 1 from guide.sessions s where s.person = p.id and s.owner)';
    const [daily, totals, accounts, joined, people, messages, emails] = await Promise.all([
      on.query<{ day: string; kind: string; name: string; n: number }>(`select to_char(day, 'YYYY-MM-DD') as day, case kind when 'page' then 'page' else name end as name, kind, sum(n)::int as n from guide.daily where ${since} and kind in ('visitor', 'page') group by 1, 2, 3 order by 1`),
      on.query<{ kind: string; name: string; n: number }>(`select kind, name, sum(n)::int as n from guide.daily where ${since} and kind <> 'visitor' group by 1, 2 order by 3 desc, 2`),
      on.query<{ n: number }>(`select count(*)::int as n ${others}`, [session.person]),
      on.query<{ n: number }>(`select count(*)::int as n ${others} and p.joined > ${TODAY} - ${days}`, [session.person]),
      on.query<{ name: string; joined: string; updates: boolean }>(`select p.name, to_char(p.joined, 'YYYY-MM-DD') as joined, p.email is not null as updates ${others} order by p.joined desc, p.name limit 200`, [session.person]),
      on.query<{ id: string; kind: string; subject: string; body: string; sent: string }>(`select id, kind, subject, body, to_char(sent at time zone 'Africa/Lagos', 'YYYY-MM-DD') as sent from guide.messages order by id desc limit 100`),
      on.query<{ id: string; email: string; since: string }>(`select id, email, to_char(email_since, 'YYYY-MM-DD') as since from guide.people where email is not null order by email_since, email`),
    ]);
    return reply({ days, today: today(), online: online(), accounts: accounts.rows[0]?.n ?? 0, joined: joined.rows[0]?.n ?? 0, people: people.rows, daily: daily.rows, totals: totals.rows, messages: messages.rows, emails: emails.rows });
  }

  const routes: Record<string, (request: Request, on: Db, url: URL) => Promise<Response>> = {
    'POST ping': ping,
    'POST nonce': async () => { const nonce = randomUUID(); return reply({ nonce }, 200, [cookie('nonce', nonce, 600)]); },
    'POST login': login,
    'POST logout': async (request, on) => {
      const token = readCookie(request, 'session');
      if (token) await on.query('delete from guide.sessions where token_hash = $1', [hash(token)]);
      return reply({}, 200, [cookie('session', '', 0)]);
    },
    'GET saves': async (request, on, url) => {
      const { person } = await must(request, on);
      const since = Number(url.searchParams.get('since')) || 0;
      const { rows } = await on.query<{ key: string; value: unknown; rev: string }>('select key, value, rev from guide.saves where person = $1 and rev > $2', [person, since]);
      return reply({ person, saves: Object.fromEntries(rows.map((row) => [row.key, { value: row.value, rev: Number(row.rev) }])) });
    },
    'PUT saves': save,
    'DELETE saves': async (request, on) => { const { person } = await must(request, on); await on.query('delete from guide.saves where person = $1', [person]); return reply({}); },
    'DELETE account': async (request, on) => { const { person } = await must(request, on); await on.query('delete from guide.people where id = $1', [person]); return reply({}, 200, [cookie('session', '', 0)]); },
    'POST updates': async (request, on) => {
      const { person } = await must(request, on);
      if (!(await subscribe(on, person, await fromGoogle(request, on, await readBody(request))))) throw new Refusal(409, 'Another Google account');
      return reply({}, 200, [cookie('nonce', '', 0)]);
    },
    // Stops the emails and forgets the address. The owner can do it for somebody who asks in a reply.
    'DELETE updates': async (request, on, url) => {
      const session = await must(request, on), other = url.searchParams.get('id');
      if (other !== null && !session.owner) throw new Refusal(403, 'Only for the owner');
      if (other !== null && !UUID.test(other)) throw new Refusal(400, 'Not readable');
      await on.query('update guide.people set email = null, email_since = null where id = $1', [other ?? session.person]);
      return reply({});
    },
    'POST message': async (request, on) => {
      const body = await readBody(request);
      const kind = text(body.kind, 20), message = text(body.body, 2000), subject = text(body.subject, 12);
      if (!MESSAGE_KINDS.includes(kind) || message.length < 3 || !/^[a-z]*$/.test(subject)) throw new Refusal(400, 'Write a few words first');
      await limit(request, on, 'message', MESSAGES_A_DAY);
      await on.query('insert into guide.messages (kind, subject, body) values ($1, $2, $3)', [kind, subject, message]);
      return reply({});
    },
    'GET numbers': numbers,
    'DELETE message': async (request, on, url) => {
      if (!(await must(request, on)).owner) throw new Refusal(403, 'Only for the owner');
      await on.query('delete from guide.messages where id = $1', [Number(url.searchParams.get('id')) || 0]);
      return reply({});
    },
  };

  return async (request) => {
    const url = new URL(request.url);
    const path = url.searchParams.get('route') ?? url.pathname.replace(/^\/api\//, '');
    const route = routes[`${request.method} ${path}`];
    try {
      if (!route) throw new Refusal(404, 'Not found');
      // Other sites cannot act in someone's name: a browser always says where a request comes from.
      if (request.method !== 'GET') {
        const origin = request.headers.get('origin');
        const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? url.host;
        if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new Refusal(403, 'Not from this site');
      }
      if (!db) return reply({ on: false });
      return await route(request, db, url);
    } catch (error) {
      if (error instanceof Refusal) return reply({ error: error.message, ...error.extra }, error.status);
      console.error(JSON.stringify({ event: 'error', route: path, message: error instanceof Error ? error.message : 'unknown' }));
      return reply({ error: 'Something went wrong' }, 500);
    }
  };
}

let live: ((request: Request) => Promise<Response>) | undefined;
function start(): (request: Request) => Promise<Response> {
  const address = process.env.DATABASE_URL?.replace('sslmode=require', 'sslmode=verify-full');
  let db: Db | undefined;
  if (address) {
    const pool = new pg.Pool({ connectionString: address, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8000, ...(process.env.DATABASE_CA && { ssl: { ca: process.env.DATABASE_CA } }) });
    pool.on('error', () => { /* an idle connection closed; the next query opens another */ });
    db = { query: async <T>(sql: string, values?: unknown[]) => ({ rows: (await pool.query(sql, values)).rows as T[] }) };
  }
  return createApi({
    db, googleId: process.env.GOOGLE_CLIENT_ID,
    owners: (process.env.OWNER_EMAILS ?? '').toLowerCase().split(',').map((email) => email.trim()).filter(Boolean),
    googleKeys: createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs')),
  });
}
export default { fetch: (request: Request) => (live ??= start())(request) };
