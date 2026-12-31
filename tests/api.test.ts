import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { createApi, type Db } from '../api/index.ts';
import { GOOGLE_ID, testDatabase, testGoogle } from './serve.ts';

let db: Db & { exec(sql: string): Promise<unknown> }, google: Awaited<ReturnType<typeof testGoogle>>, api: (request: Request) => Promise<Response>;
before(async () => { db = await testDatabase(); google = await testGoogle(); api = createApi({ db, googleId: GOOGLE_ID, owners: ['owner@gmail.com'], googleKeys: google.keys }); });

const SITE = 'https://guide.test';
/** A browser: keeps its cookies and says where it comes from. */
function browser(address = '10.0.0.1', agent = 'Mozilla/5.0 (Linux; Android 14) Mobile') {
  const jar = new Map<string, string>();
  const call = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const answer = await api(new Request(`${SITE}/api/${path}`, { method, headers: { host: 'guide.test', origin: SITE, 'user-agent': agent, 'x-real-ip': address, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...headers }, ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }) }));
    for (const line of answer.headers.getSetCookie()) {
      assert.match(line, /^__Host-.*; Path=\/; .*HttpOnly; Secure; SameSite=Lax$/, 'cookies are closed to scripts and other sites');
      const [, name = '', value = ''] = /^([^=]+)=([^;]*)/.exec(line) ?? []; if (value) jar.set(name, value); else jar.delete(name);
    }
    return { status: answer.status, ...(await answer.json() as Record<string, any>) } as Record<string, any> & { status: number };
  };
  return { jar, call, async login(claims: Record<string, unknown>) { const { nonce } = await call('POST', 'nonce', {}); return call('POST', 'login', { credential: await google.sign({ nonce, ...claims }) }); } };
}

test('two people never see or change each other’s progress', async () => {
  const ada = browser(), bola = browser();
  assert.equal((await ada.login({ sub: '1', given_name: 'Ada' })).me.name, 'Ada'); assert.equal((await bola.login({ sub: '2', given_name: 'Bola' })).status, 200);
  const first = await ada.call('PUT', 'saves', { key: 'steps-v1', value: ['a1'], rev: 0 }); assert.equal(first.status, 200);
  assert.deepEqual((await bola.call('GET', 'saves')).saves, {});
  assert.equal((await bola.call('PUT', 'saves', { key: 'steps-v1', value: ['x'], rev: first.rev })).status, 200);
  assert.deepEqual((await ada.call('GET', 'saves')).saves['steps-v1'], { value: ['a1'], rev: first.rev });
  assert.deepEqual((await ada.call('GET', `saves?since=${first.rev}`)).saves, {}, 'only what is newer is sent');
  assert.equal((await bola.call('DELETE', 'saves')).status, 200); assert.ok((await ada.call('GET', 'saves')).saves['steps-v1']);
});

test('an older copy never replaces a newer one', async () => {
  const phone = browser(), laptop = browser(); await phone.login({ sub: '3' }); await laptop.login({ sub: '3' });
  const { rev } = await phone.call('PUT', 'saves', { key: 'docs-v1', value: { have: { cv: true } }, rev: 0 });
  const clash = await laptop.call('PUT', 'saves', { key: 'docs-v1', value: { have: {} }, rev: 0 }); assert.equal(clash.status, 409); assert.deepEqual(clash.value, { have: { cv: true } }); assert.equal(clash.rev, rev);
  const next = await laptop.call('PUT', 'saves', { key: 'docs-v1', value: { have: { cv: true, photo: true } }, rev }); assert.ok(next.rev > rev);
});

test('only what Google signed for this site, just now, opens an account', async () => {
  const b = browser(), { nonce } = await b.call('POST', 'nonce', {}), stranger = await testGoogle();
  const bad: [string, string][] = [['another site', await google.sign({ sub: '9', nonce }, 'other.apps.googleusercontent.com')], ['old', await google.sign({ sub: '9', nonce }, GOOGLE_ID, '-1m')], ['wrong key', await stranger.sign({ sub: '9', nonce })], ['another visit', await google.sign({ sub: '9', nonce: 'else' })], ['no nonce', await google.sign({ sub: '9' })], ['rubbish', 'abc']];
  for (const [why, credential] of bad) assert.equal((await b.call('POST', 'login', { credential })).status, 401, why);
  const good = await google.sign({ sub: '9', nonce }); assert.equal((await b.call('POST', 'login', { credential: good })).status, 200); assert.equal((await b.call('POST', 'login', { credential: good })).status, 400, 'used once');
  assert.equal((await db.query<{ n: number }>(`select count(*)::int as n from guide.people where google_id = '9'`)).rows[0]?.n, 1);
});

test('without asking for updates no email address is stored, and no readable session ever is', async () => {
  const b = browser(); await b.login({ sub: '4', email: 'secret.person@gmail.com', email_verified: true, given_name: 'Chi', picture: 'https://x/y' });
  const all = JSON.stringify([(await db.query('select * from guide.people')).rows, (await db.query('select * from guide.sessions')).rows]);
  assert.ok(!all.includes('secret.person')); assert.ok(!all.includes(b.jar.get('__Host-session') ?? 'missing'));
});

test('an email address is kept only while somebody wants updates', async () => {
  const mail = { sub: '20', email: 'Chi@Gmail.com', email_verified: true }, stored = async () => (await db.query<{ email: string | null; since: string | null }>(`select email, email_since::text as since from guide.people where google_id = '20'`)).rows[0];
  const b = browser(), signIn = async (who: ReturnType<typeof browser>, claims: Record<string, unknown>, updates: unknown) => { const { nonce } = await who.call('POST', 'nonce', {}); return who.call('POST', 'login', { credential: await google.sign({ nonce, ...claims }), updates }); };
  const ask = async (who: ReturnType<typeof browser>, claims: Record<string, unknown>) => { const { nonce } = await who.call('POST', 'nonce', {}); return (await who.call('POST', 'updates', { credential: await google.sign({ nonce, ...claims }) })).status; };
  for (const no of [undefined, false, 'true', 1]) assert.equal((await signIn(b, mail, no)).me.updates, false); assert.equal((await stored())?.email, null);
  assert.equal((await signIn(b, { ...mail, email_verified: false }, true)).me.updates, false, 'Google has not checked the address'); assert.equal((await stored())?.email, null);
  assert.equal((await signIn(b, mail, true)).me.updates, true); assert.equal((await stored())?.email, 'chi@gmail.com'); assert.match((await stored())?.since ?? '', /^20\d\d-/);
  assert.equal((await b.call('POST', 'ping', { first: true })).me.updates, true); assert.equal((await signIn(browser(), mail, false)).me.updates, true, 'a second phone does not stop them');
  assert.equal((await b.call('DELETE', 'updates')).status, 200); assert.deepEqual(await stored(), { email: null, since: null }); assert.equal((await b.call('POST', 'ping', { first: true })).me.updates, false);
  assert.equal(await ask(b, { sub: '21', email: 'other@gmail.com', email_verified: true }), 409, 'only the account that is signed in'); assert.equal(await ask(browser(), mail), 401); assert.equal((await stored())?.email, null);
  assert.equal(await ask(b, mail), 200); assert.equal((await stored())?.email, 'chi@gmail.com');
  // the owner sees the list and can take somebody off it; nobody else can
  const owner = browser(); await owner.login({ sub: '7', email: 'owner@gmail.com', email_verified: true }); const { emails } = await owner.call('GET', 'numbers'); assert.deepEqual(emails.map((m: { email: string }) => m.email), ['chi@gmail.com']);
  const other = browser(); await other.login({ sub: '22' }); assert.equal((await other.call('DELETE', `updates?id=${emails[0].id}`)).status, 403); assert.equal((await stored())?.email, 'chi@gmail.com');
  assert.equal((await owner.call('DELETE', 'updates?id=x')).status, 400); assert.equal((await owner.call('DELETE', `updates?id=${emails[0].id}`)).status, 200); assert.equal((await stored())?.email, null);
  await ask(b, mail); await b.call('DELETE', 'account'); assert.equal(await stored(), undefined, 'deleting the account deletes the address');
});

test('requests from other sites and signed-out browsers are refused', async () => {
  const b = browser(); await b.login({ sub: '5' });
  assert.equal((await b.call('DELETE', 'account', undefined, { origin: 'https://evil.test' })).status, 403); assert.equal((await b.call('DELETE', 'account', undefined, { origin: 'null' })).status, 403);
  const session = b.jar.get('__Host-session') ?? ''; assert.equal((await b.call('POST', 'logout', {})).status, 200); assert.equal((await b.call('GET', 'saves')).status, 401);
  b.jar.set('__Host-session', session); assert.equal((await b.call('GET', 'saves')).status, 401, 'an old cookie is dead after signing out');
});

test('deleting an account removes everything in it, on every phone', async () => {
  const a = browser(), other = browser(); const { me } = await a.login({ sub: '6' }); await other.login({ sub: '6' }); await a.call('PUT', 'saves', { key: 'me-v1', value: { name: 'X' }, rev: 0 });
  assert.equal((await a.call('DELETE', 'account')).status, 200); assert.equal((await other.call('GET', 'saves')).status, 401);
  for (const table of ['saves', 'sessions']) assert.equal((await db.query<{ n: number }>(`select count(*)::int as n from guide.${table} where person = $1`, [me.id])).rows[0]?.n, 0, table);
});

test('the numbers are for the owner only', async () => {
  const claims = { sub: '7', email: 'owner@gmail.com', email_verified: true }, owner = browser(), visitor = browser();
  assert.equal((await visitor.call('GET', 'numbers')).status, 401); await visitor.login({ sub: '8', email: 'someone@gmail.com', email_verified: true }); assert.equal((await visitor.call('GET', 'numbers')).status, 403); assert.equal((await visitor.call('DELETE', 'message?id=1')).status, 403);
  for (const fake of [{ ...claims, email_verified: false }, { ...claims, email: 'owner@gmail.com.evil.test' }, { sub: '7b', email: 'owner@gmail.com' }]) assert.equal((await browser().login(fake)).me.owner, false);
  assert.equal((await owner.login(claims)).me.owner, true); assert.equal((await owner.call('GET', 'numbers?days=7')).status, 200);
});

test('visits are counted once a day as totals, and robots are not', async () => {
  await db.exec('delete from guide.daily'); const id = () => crypto.randomUUID(), one = id();
  const ping = { page: 'test', first: true, visitor: 'new', from: 'www.google.com' };
  const r = await browser().call('POST', 'ping', { ...ping, id: one }, { 'x-vercel-ip-country': 'NG' }); assert.deepEqual([r.online, r.google, r.me], [1, GOOGLE_ID, null]);
  assert.equal((await browser('10.0.0.2').call('POST', 'ping', { id: id(), page: 'cards', first: true })).online, 2);
  await browser('10.0.0.3', 'Googlebot/2.1').call('POST', 'ping', { ...ping, id: id() }); await browser().call('POST', 'ping', { ...ping, id: id(), page: '<script>', from: 'a b' });
  await browser().call('POST', 'ping', { subject: 'law', stage: 2 }); await browser().call('POST', 'ping', { subject: 'x'.repeat(50), stage: 99 });
  assert.equal((await browser().call('POST', 'ping', { id: one, bye: true })).status, 200); assert.equal((await browser().call('POST', 'ping', {})).online, 2, 'the page that closed is gone at once');
  const { rows } = await db.query<{ kind: string; name: string; n: number }>('select kind, name, n from guide.daily order by kind, name');
  assert.deepEqual(rows.map((x) => `${x.kind} ${x.name} ${x.n}`), ['country NG 1', 'device phone 1', 'from google.com 1', 'page cards 1', 'page test 1', 'stage 2 1', 'subject law 1', 'visitor new 1']);
  const owner = browser(); await owner.login({ sub: '7', email: 'owner@gmail.com', email_verified: true }); const d = await owner.call('GET', 'numbers?days=7'); assert.deepEqual(d.daily.map((x: { name: string; n: number }) => [x.name, x.n]).sort(), [['new', 1], ['page', 2]]);
});

test('the owner sees who signed in, and is never counted as a visitor', async () => {
  await db.exec('delete from guide.daily; delete from guide.people'); const ping = { page: 'index', first: true, visitor: 'new' }, claims = { sub: '7', given_name: 'Jo', email: 'owner@gmail.com', email_verified: true };
  const ada = browser('10.1.0.1'), bola = browser('10.1.0.2'), phone = browser('10.1.0.3'), laptop = browser('10.1.0.4');
  await ada.login({ sub: '20', given_name: 'Ada' }); const google = { sub: '21', given_name: 'Bola', email: 'bola@gmail.com', email_verified: true }; await bola.login(google); await db.exec("update guide.people set email = 'bola@gmail.com' where google_id = '21'");
  await phone.login(claims); const before = (await ada.call('POST', 'ping', { ...ping, id: crypto.randomUUID() })).online;
  assert.equal((await phone.call('POST', 'ping', { ...ping, id: crypto.randomUUID() })).online, before, 'signed in as the owner'); assert.equal((await laptop.call('POST', 'ping', { ...ping, id: crypto.randomUUID(), mine: true })).online, before, 'signed out on the owner\u2019s laptop'); await laptop.call('POST', 'ping', { mine: true, subject: 'law', stage: 1 });
  const d = await phone.call('GET', 'numbers'); assert.deepEqual(d.daily.map((x: { name: string; n: number }) => [x.name, x.n]).sort(), [['new', 1], ['page', 1]]); assert.deepEqual(d.totals.filter((x: { kind: string }) => /subject|stage/.test(x.kind)), []);
  assert.deepEqual([d.accounts, d.joined, d.people.map((x: { name: string; updates: boolean }) => [x.name, x.updates])], [2, 2, [['Ada', false], ['Bola', true]]]); assert.deepEqual(Object.keys(d.people[0]).sort(), ['joined', 'name', 'updates'], 'nothing else about them');
});

/** Plays visits against a clock we control. Remembers when the database was asked to write, and what. */
function quietly(fail = () => false) {
  let clock = Date.UTC(2026, 11, 29, 6), total = 0; const writes: number[] = [];
  const db: Db = { query: async (sql, values) => { if (sql.includes('guide.daily')) { if (fail()) throw new Error('asleep'); writes.push(clock); total += (values?.[3] as number[]).reduce((a, b) => a + b, 0); } return { rows: [] }; } };
  const run = createApi({ db, googleId: GOOGLE_ID, owners: [], googleKeys: google.keys, now: () => clock });
  const send = (body: unknown) => run(new Request(`${SITE}/api/ping`, { method: 'POST', headers: { host: 'guide.test', origin: SITE, 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify(body) }));
  return { writes, saved: () => total, wait: (ms: number) => { clock += ms; }, send };
}
test('on a busy day the free database still sleeps most of the time', async () => {
  const site = quietly(); let visits = 0;
  for (let minute = 0; minute < 24 * 60; minute++) { if (minute % 2) { visits++; await site.send({ id: crypto.randomUUID(), page: 'index', first: true }); } else await site.send({ id: crypto.randomUUID() }); site.wait(60_000); }
  let awake = 0, until = 0; for (const at of site.writes) { awake += at + 300_000 - Math.max(at, until); until = at + 300_000; }
  assert.ok(awake / 86_400_000 < 0.45, `awake ${Math.round(awake / 864_000)}% of the day`); assert.ok(visits - site.saved() < 10, `${visits - site.saved()} visits still waiting`);
});
test('on a quiet day every visit is saved at once', async () => {
  const site = quietly();
  for (let hour = 1; hour <= 24; hour++) { const id = crypto.randomUUID(); await site.send({ id, page: 'index', first: true }); site.wait(120_000); await site.send({ id, page: 'cards', first: true }); assert.equal(site.saved(), hour * 2); await site.send({ id, bye: true }); site.wait(3_480_000); }
});
test('visits are kept when the database does not answer', async () => {
  let down = true; const site = quietly(() => down);
  assert.equal((await site.send({ page: 'index', first: true })).status, 500); down = false; site.wait(60_000);
  assert.equal((await site.send({ page: 'cards', first: true })).status, 200); assert.equal(site.saved(), 2);
});

test('messages reach the owner, with a daily limit for each address', async () => {
  const b = browser('10.9.9.9'); assert.equal((await b.call('POST', 'message', { kind: 'news', body: 'x' })).status, 400); assert.equal((await b.call('POST', 'message', { kind: 'spam', body: 'hello' })).status, 400);
  for (let i = 0; i < 15; i++) assert.equal((await b.call('POST', 'message', { kind: 'question', subject: 'law', body: `What is a contract? ${i}` })).status, 200);
  assert.equal((await b.call('POST', 'message', { kind: 'news', body: 'one more' })).status, 429); assert.equal((await browser('10.9.9.8').call('POST', 'message', { kind: 'news', body: 'from elsewhere' })).status, 200);
  assert.ok(!JSON.stringify((await db.query('select * from guide.tries')).rows).includes('10.9.9'), 'no addresses are kept');
  const owner = browser(); await owner.login({ sub: '7', email: 'owner@gmail.com', email_verified: true }); const d = await owner.call('GET', 'numbers'); assert.equal(d.messages.length, 16); await owner.call('DELETE', `message?id=${d.messages[0].id}`); assert.equal((await owner.call('GET', 'numbers')).messages.length, 15);
});

test('bad input is refused without breaking', async () => {
  const b = browser(); await b.login({ sub: '10' });
  for (const body of ['{', '[]', '"x"', 'null']) assert.equal((await b.call('PUT', 'saves', body)).status, 400);
  assert.equal((await b.call('PUT', 'saves', { key: 'other', value: {}, rev: 0 })).status, 400); assert.equal((await b.call('PUT', 'saves', { key: 'me-v1', value: 'text', rev: 0 })).status, 400);
  assert.equal((await b.call('PUT', 'saves', JSON.stringify({ key: 'me-v1', value: { a: 'x'.repeat(700_001) }, rev: 0 }))).status, 413);
  assert.equal((await b.call('GET', 'nothing')).status, 404); assert.equal((await b.call('GET', 'saves?since=abc')).status, 200);
});

test('without a database the site is told that accounts are off', async () => {
  const off = createApi({ db: undefined, googleId: undefined, owners: [], googleKeys: google.keys });
  const r = await off(new Request(`${SITE}/api/ping`, { method: 'POST', headers: { host: 'guide.test', origin: SITE }, body: '{}' })); assert.deepEqual(await r.json(), { on: false });
});
