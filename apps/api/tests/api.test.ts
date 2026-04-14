import request from 'supertest';
import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import { app } from '../src/app';
import { pool } from '../src/db';

describe('API (integration)', () => {
  let seededId: string;

  beforeAll(async () => {
    // Ensure table exists (idempotent)
    await pool.query(`
      create table if not exists posts (
        id uuid primary key default gen_random_uuid(),
        title text not null,
        body text not null,
        tags text[] not null default '{}',
        published boolean not null default true,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    `);

    const result = await pool.query<{ id: string }>(
      `insert into posts (slug, title, body, tags, published) values ($1, $2, $3, $4, $5) returning id;`,
      ['test-post-slug', 'Test post', 'Test body', ['TestTag'], true],
    );
    seededId = result.rows[0]!.id;
  });

  afterAll(async () => {
    if (seededId) {
      await pool.query('delete from posts where id = $1;', [seededId]);
    }
    await pool.end();
  });

  it('GET /ready returns ok true and db ok true', async () => {
    const res = await request(app).get('/ready');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, db: { ok: true } });
  });

  it('GET /posts returns a paginated response', async () => {
    const res = await request(app).get('/posts');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.posts)).toBe(true);
    expect(res.body.posts.length).toBeGreaterThan(0);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.page).toBe(1);
  });

  it('GET /posts/:id returns a post for existing id', async () => {
    const res = await request(app).get(`/posts/${seededId}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(seededId);
    expect(res.body.title).toBe('Test post');
    expect(res.body.tags).toEqual(['TestTag']);
  });

  it('GET /health returns basic ok true', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('GET /posts/:id returns 404 for missing id', async () => {
    const missingId = '00000000-0000-4000-8000-000000000000';
    const res = await request(app).get(`/posts/${missingId}`);
    expect(res.status).toBe(404);
    expect(res.body?.error?.code).toBe('NOT_FOUND');
  });

  it('GET /posts/:idOrSlug returns 404 for invalid slug/id', async () => {
    const res = await request(app).get('/posts/not-an-existing-slug');
    expect(res.status).toBe(404);
    expect(res.body?.error?.code).toBe('NOT_FOUND');
  });

  describe('CRUD Posts (Admin only)', () => {
    let adminToken: string;
    let createdPostId: string;

    beforeAll(async () => {
      const { generateToken } = await import('../src/auth');
      adminToken = generateToken({ userId: '00000000-0000-4000-8000-000000000000', email: 'admin@test.com', isAdmin: true });
    });

    afterAll(async () => {
      if (createdPostId) {
        await pool.query('delete from posts where id = $1;', [createdPostId]);
      }
    });

    it('POST /posts requires auth', async () => {
      const res = await request(app).post('/posts').send({ title: 'A', body: 'B' });
      expect(res.status).toBe(401);
    });

    it('POST /posts creates post when admin', async () => {
      const res = await request(app)
        .post('/posts')
        .set('Cookie', [`token=${adminToken}`])
        .send({ title: 'New post', body: 'New body', tags: ['Backend'], published: false });
      expect(res.status).toBe(201);
      expect(res.body.title).toBe('New post');
      expect(res.body.published).toBe(false);
      createdPostId = res.body.id;
    });

    it('GET /posts with draft status strictly isolates drafts when admin', async () => {
      const res = await request(app)
        .get('/posts?status=draft')
        .set('Cookie', [`token=${adminToken}`]);
      expect(res.status).toBe(200);
      expect(res.body.posts[0].published).toBe(false);
    });

    it('GET /posts securely rejects unauthenticated draft requests', async () => {
      const res = await request(app).get(`/posts/${createdPostId}`);
      expect(res.status).toBe(404);
    });

    it('PUT /posts/:id updates post', async () => {
      const res = await request(app)
        .put(`/posts/${createdPostId}`)
        .set('Cookie', [`token=${adminToken}`])
        .send({ title: 'Updated post', body: 'Updated body', tags: ['UpdatedTag'], published: true });
      expect(res.status).toBe(200);
      expect(res.body.title).toBe('Updated post');
      expect(res.body.tags).toEqual(['UpdatedTag']);
      expect(res.body.published).toBe(true);
    });

    it('DELETE /posts/:id deletes post', async () => {
      const res = await request(app)
        .delete(`/posts/${createdPostId}`)
        .set('Cookie', `token=${adminToken}`);
      expect(res.status).toBe(204);

      const getRes = await request(app).get(`/posts/${createdPostId}`);
      expect(getRes.status).toBe(404);
    });
  });
});

