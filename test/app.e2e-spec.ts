import { generateKeyPairSync, createSign } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { PasswordHasher } from '@nestjs/authentication';
import pg from 'pg';
import request from 'supertest';
import { AppModule } from './../src/app.module.js';
import { setupApp } from './../src/setup.js';

// Google o'rniga soxta OIDC provayder: tarmoqsiz to'liq kirish oqimi tekshiriladi.
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
let identity = { sub: 'g-1', email: 'g@example.com', email_verified: true, name: 'Gulnora' };
let nonce = '';
const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
function idToken() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'RS256', kid: 'k' })}.${b64({ iss: 'https://accounts.google.com', aud: 'test-id', iat: now, exp: now + 300, nonce, ...identity })}`;
  return `${body}.${createSign('RSA-SHA256').update(body).sign(privateKey, 'base64url')}`;
}
async function fakeGoogle(input: string | URL | Request) {
  const url = String(input instanceof Request ? input.url : input);
  const json = (v: object) => new Response(JSON.stringify(v), { headers: { 'content-type': 'application/json' } });
  const base = 'https://accounts.google.com';
  if (url.endsWith('openid-configuration'))
    return json({ issuer: base, authorization_endpoint: `${base}/auth`, token_endpoint: `${base}/token`, jwks_uri: `${base}/jwks` });
  if (url.endsWith('/token')) return json({ access_token: 'a', token_type: 'Bearer', id_token: idToken() });
  if (url.endsWith('/jwks')) return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k', alg: 'RS256', use: 'sig' }] });
  throw new Error(`unexpected ${url}`);
}

describe('TravelMate (e2e)', () => {
  let app: NestExpressApplication;
  let dir: string;
  const tomorrow = new Date(Date.now() + 29 * 3600_000).toISOString().slice(0, 10);
  const booking = { from: 'TAS', to: 'IST', flightNumber: 'HY-271', date: tomorrow, cabin: 'Economy', phone: '+998901234567', passengers: [{ name: 'Ali Valiyev', seat: '5A' }] };

  const agent = () => request.agent(app.getHttpServer());
  async function signUp(email: string) {
    const a = agent();
    await a.post('/auth/register').send({ name: 'Ali Valiyev', email, password: 'secret123' }).expect(201);
    return a;
  }
  async function googleSignIn(a: ReturnType<typeof agent>, start = '/auth/google') {
    const begin = await a.get(start).expect(302);
    const url = new URL(begin.headers.location);
    nonce = url.searchParams.get('nonce')!;
    return a.get(`/auth/google/callback?code=c&state=${url.searchParams.get('state')}`).expect(302);
  }

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'tm-'));
    process.env.DATA_FILE = join(dir, 'db.json');
    // TEST_DATABASE_URL berilsa, testlar haqiqiy Postgres'da ishlaydi (app_state tozalanadi!).
    if (process.env.TEST_DATABASE_URL) {
      process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
      const client = new pg.Client(process.env.TEST_DATABASE_URL);
      await client.connect();
      await client.query('DROP TABLE IF EXISTS app_state');
      await client.end();
    } else delete process.env.DATABASE_URL;
    process.env.GOOGLE_CLIENT_ID = 'test-id';
    process.env.GOOGLE_CLIENT_SECRET = 'test-secret';
    vi.stubGlobal('fetch', fakeGoogle);
    const module = await Test.createTestingModule({ imports: [AppModule.register()] })
      .overrideProvider(PasswordHasher).useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    setupApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true, force: true });
  });

  it('registers, logs in, logs out; never returns the hash', async () => {
    const a = await signUp('a@example.com');
    const me = await a.get('/auth/me').expect(200);
    expect(me.body.user.email).toBe('a@example.com');
    expect(JSON.stringify(me.body)).not.toContain('passwordHash');
    await a.post('/auth/logout').expect(204);
    expect((await a.get('/auth/me')).body.user).toBeNull();
    await a.post('/auth/login').send({ email: 'a@example.com', password: 'wrong' }).expect(401);
    await a.post('/auth/login').send({ email: 'A@example.com', password: 'secret123' }).expect(200);
    await agent().post('/auth/register').send({ name: 'Xx', email: 'a@example.com', password: 'secret123' }).expect(409);
  });

  it('limits repeated sign-in attempts', async () => {
    const a = agent();
    const attempt = () => a.post('/auth/login').send({ email: 'x@example.com', password: 'wrong' });
    for (let i = 0; i < 20; i++) await attempt().expect(401);
    await attempt().expect(429);
  });

  it('requires sign-in for private routes', async () => {
    await agent().get('/bookings').expect(401);
    await agent().get('/chat/umumiy').expect(401);
    await agent().post('/bookings').send(booking).expect(401);
  });

  it('books with server price, blocks taken seats and other users', async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    const created = await a.post('/bookings').send({ ...booking, price: 1 }).expect(201);
    const id = created.body[0].id;
    expect(created.body[0].price).toBeGreaterThan(1_000_000);
    await b.post('/bookings').send(booking).expect(409);
    await b.post('/bookings').send({ ...booking, passengers: [{ name: 'Bek', seat: '1A' }] }).expect(400);
    await b.post('/bookings').send({ ...booking, date: '2020-01-01' }).expect(400);
    expect((await b.get('/bookings')).body).toHaveLength(0);
    await b.patch(`/bookings/${id}/cancel`).expect(404);
    await b.get(`/bookings/${id}/qr`).expect(404);
    expect((await b.get('/bookings')).body).toEqual([]);
    await a.get(`/bookings/${id}/qr`).expect(200).expect('Content-Type', /svg/);
    await a.patch(`/bookings/${id}/cancel`).expect(204);
    await b.post('/bookings').send(booking).expect(201);
  });

  it('gives one seat to only one of simultaneous bookings', async () => {
    const users = [];
    for (const n of [1, 2, 3, 4]) users.push(await signUp(`u${n}@example.com`));
    const results = await Promise.all(users.map((u) => u.post('/bookings').send(booking)));
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
  });

  it('shows only opted-in companions without contact data', async () => {
    const a = await signUp('a@example.com');
    const b = await signUp('b@example.com');
    await a.post('/bookings').send(booking).expect(201);
    await b.post('/bookings').send({ ...booking, passengers: [{ name: 'Bek', seat: '5B' }] }).expect(201);
    expect((await a.get('/me/travelers')).body[0].people).toEqual([]);
    await b.patch('/me').send({ visibleToTravelers: true }).expect(200);
    expect((await a.get('/me/travelers')).body[0].people).toEqual([{ name: 'Ali', avatar: null }]);
  });

  it('creates an account through Google', async () => {
    identity = { sub: 'g-1', email: 'g@example.com', email_verified: true, name: 'Gulnora' };
    const a = agent();
    const done = await googleSignIn(a);
    expect(done.headers.location).toBe('/profile.html');
    expect((await a.get('/auth/me')).body.user).toMatchObject({ email: 'g@example.com', hasGoogle: true });
  });

  it('does not auto-link Google to a password account, but allows explicit linking', async () => {
    identity = { sub: 'g-2', email: 'a@example.com', email_verified: true, name: 'Ali' };
    const a = await signUp('a@example.com');
    const refused = await googleSignIn(agent());
    expect(refused.headers.location).toBe('/login.html?error=use_password');
    const linked = await googleSignIn(a, '/auth/google/link');
    expect(linked.headers.location).toBe('/profile.html?linked=1');
    expect((await a.get('/auth/me')).body.user.hasGoogle).toBe(true);
  });
});
