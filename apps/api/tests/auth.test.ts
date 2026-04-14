import { test, expect, describe, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { pool } from '../src/db';
import bcrypt from 'bcrypt';

describe('Auth Endpoints', () => {
  let testUserEmail = 'testadmin@example.com';
  let testUserId: string;

  beforeAll(async () => {
    // Ensure table exists (idempotent)
    await pool.query(`
      create table if not exists users (
        id uuid primary key default gen_random_uuid(),
        email text unique not null,
        password_hash text not null,
        is_admin boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    `);

    const hash = await bcrypt.hash('testpassword', 10);
    const result = await pool.query<{ id: string }>(
      `insert into users (email, password_hash, is_admin) values ($1, $2, true) returning id;`,
      [testUserEmail, hash]
    );
    testUserId = result.rows[0]!.id;
  });

  afterAll(async () => {
    if (testUserId) {
      await pool.query('delete from users where id = $1;', [testUserId]);
    }
  });

  test('POST /auth/login fails without credentials', async () => {
    const res = await request(app).post('/auth/login').send({});
    expect(res.status).toBe(400);
  });

  test('POST /auth/login fails with invalid credentials', async () => {
    const res = await request(app).post('/auth/login').send({ email: testUserEmail, password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  test('POST /auth/login succeeds with valid credentials', async () => {
    const res = await request(app).post('/auth/login').send({ email: testUserEmail, password: 'testpassword' });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.user.email).toBe(testUserEmail);
    expect(res.body.user.isAdmin).toBe(true);

    const cookies = res.header['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies![0]).toMatch(/token=.*HttpOnly/i);
  });

  test('GET /admin/ping requires auth', async () => {
    const res = await request(app).get('/admin/ping');
    expect(res.status).toBe(401);
  });

  test('GET /admin/ping succeeds with auth', async () => {
    // Login to get cookie
    const loginRes = await request(app).post('/auth/login').send({ email: testUserEmail, password: 'testpassword' });
    const cookies = loginRes.header['set-cookie'];

    const res = await request(app)
      .get('/admin/ping')
      .set('Cookie', cookies!);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  test('POST /auth/logout clears token', async () => {
    const loginRes = await request(app).post('/auth/login').send({ email: testUserEmail, password: 'testpassword' });
    const cookies = loginRes.header['set-cookie'];

    const res = await request(app)
      .post('/auth/logout')
      .set('Cookie', cookies!);
    expect(res.status).toBe(200);
    // Express clearCookie typically sets the cookie to empty value or expiration dates in the past
    expect(res.header['set-cookie']![0]).toMatch(/token=;/);
  });
});
