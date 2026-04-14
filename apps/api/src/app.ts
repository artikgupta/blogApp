import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import crypto from 'crypto';
import { dbCheck, pool } from './db';
import { generateToken, requireAuth, requireAdmin } from './auth';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { S3Client } from '@aws-sdk/client-s3';
import multerS3 from 'multer-s3';
import path from 'path';

export const app = express();

// Request ID
app.use((req, res, next) => {
  (req as any).id = crypto.randomUUID();
  next();
});

// Structured Logging
morgan.token('id', (req: any) => req.id);
app.use(morgan(':id :method :url :status :response-time ms - :res[content-length]'));

app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(express.json());
app.use(cookieParser());

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  }
});

const upload = multer({
  storage: multerS3({
    s3,
    bucket: process.env.AWS_S3_BUCKET_NAME || 'test-bucket',
    contentType: multerS3.AUTO_CONTENT_TYPE,
    key: (req, file, cb) => {
      const uniqueSuffix = crypto.randomUUID();
      const ext = path.extname(file.originalname);
      cb(null, `${uniqueSuffix}${ext}`);
    }
  })
});

const webOrigin = process.env.WEB_ORIGIN || 'http://localhost:5173';
app.use(
  cors({
    origin: [webOrigin],
    credentials: true,
  }),
);

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, 
  limit: 5, 
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many login attempts, please try again later' } },
});

app.get('/', (_req, res) => {
  res.type('text/plain').send('BlogApp API');
});

app.get('/ready', (_req, res) => {
  void (async () => {
    try {
      await dbCheck();
      res.json({ ok: true, db: { ok: true } });
    } catch {
      res.status(500).json({ ok: false, db: { ok: false } });
    }
  })();
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/posts', (req, res) => {
  void (async () => {
    try {
      const page = Math.max(1, parseInt(req.query.page as string) || 1);
      const limit = Math.max(1, Math.min(50, parseInt(req.query.limit as string) || 10));
      const search = (req.query.search as string) || '';
      const tag = (req.query.tag as string) || '';
      const offset = (page - 1) * limit;
      const statusParam = (req.query.status as string) || 'published';

      let isAdmin = false;
      try {
        const token = req.cookies?.token;
        if (token) {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret') as any;
          if (decoded.isAdmin) isAdmin = true;
        }
      } catch (e) {}

      let query = 'select id, slug, title, body, tags, published, created_at, updated_at from posts';
      let countQuery = 'select count(*)::int as total from posts';
      const params: any[] = [];
      const countParams: any[] = [];
      const conditions: string[] = [];

      if (isAdmin && statusParam === 'all') {
        // no status condition
      } else if (isAdmin && statusParam === 'draft') {
        conditions.push('published = false');
      } else {
        conditions.push('published = true');
      }

      if (search) {
        conditions.push('(title ilike $' + (params.length + 1) + ' or body ilike $' + (params.length + 1) + ')');
        params.push(`%${search}%`);
        countParams.push(`%${search}%`);
      }

      if (tag) {
        conditions.push('$' + (params.length + 1) + ' = ANY(tags)');
        params.push(tag);
        countParams.push(tag);
      }

      if (conditions.length > 0) {
        query += ' where ' + conditions.join(' and ');
        countQuery += ' where ' + conditions.join(' and ');
      }

      query += ` order by created_at desc limit $${params.length + 1} offset $${params.length + 2};`;
      params.push(limit, offset);

      const [result, countResult] = await Promise.all([
        pool.query(query, params),
        pool.query(countQuery, countParams),
      ]);

      const total = countResult.rows[0].total;
      const totalPages = Math.ceil(total / limit);

      res.json({
        posts: result.rows,
        total,
        page,
        limit,
        totalPages: totalPages === 0 ? 1 : totalPages,
      });
    } catch (err: any) {
      console.error('Fetch Posts Error:', err);
      res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to load posts' } });
    }
  })();
});

app.get('/posts/:idOrSlug', (req, res) => {
  void (async () => {
    try {
      const idOrSlug = req.params.idOrSlug;
      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idOrSlug);

      let isAdmin = false;
      try {
        const token = req.cookies?.token;
        if (token) {
          const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecret') as any;
          if (decoded.isAdmin) isAdmin = true;
        }
      } catch (e) {}

      const query = isUuid
        ? 'select id, slug, title, body, tags, published, created_at, updated_at from posts where id = $1 limit 1;'
        : 'select id, slug, title, body, tags, published, created_at, updated_at from posts where slug = $1 limit 1;';

      const result = await pool.query(query, [idOrSlug]);
      const post = result.rows[0];
      if (!post) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Post not found' } });
        return;
      }
      
      if (!post.published && !isAdmin) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Post not found' } });
        return;
      }

      res.json(post);
    } catch {
      res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to load post' } });
    }
  })();
});
app.post('/posts', requireAuth, requireAdmin, (req, res) => {
  void (async () => {
    try {
      const { title, body } = req.body;
      const tags = Array.isArray(req.body.tags) ? req.body.tags.filter((t: any) => typeof t === 'string' && t.trim() !== '') : [];
      const published = req.body.published === undefined ? true : Boolean(req.body.published);

      if (!title || !body || typeof title !== 'string' || typeof body !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Title and body are required' } });
        return;
      }
      const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');
      const slugHash = crypto.randomUUID().split('-')[0];
      const slug = slugBase ? `${slugBase}-${slugHash}` : `post-${slugHash}`;

      const result = await pool.query(
        'insert into posts (slug, title, body, tags, published) values ($1, $2, $3, $4, $5) returning id, slug, title, body, tags, published, created_at, updated_at;',
        [slug, title, body, tags, published],
      );
      res.status(201).json(result.rows[0]);
    } catch {
      res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to create post' } });
    }
  })();
});

app.put('/posts/:id', requireAuth, requireAdmin, (req, res) => {
  void (async () => {
    try {
      const id = req.params.id as string;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
      if (!isUuid) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid post id' } });
        return;
      }
      const { title, body } = req.body;
      const tags = Array.isArray(req.body.tags) ? req.body.tags.filter((t: any) => typeof t === 'string' && t.trim() !== '') : [];
      const published = req.body.published === undefined ? true : Boolean(req.body.published);

      if (!title || !body || typeof title !== 'string' || typeof body !== 'string') {
        res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Title and body are required' } });
        return;
      }
      const result = await pool.query(
        'update posts set title = $1, body = $2, tags = $3, published = $4 where id = $5 returning id, slug, title, body, tags, published, created_at, updated_at;',
        [title, body, tags, published, id],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Post not found' } });
        return;
      }
      res.json(result.rows[0]);
    } catch {
      res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to update post' } });
    }
  })();
});

app.delete('/posts/:id', requireAuth, requireAdmin, (req, res) => {
  void (async () => {
    try {
      const id = req.params.id as string;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
      if (!isUuid) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid post id' } });
        return;
      }
      const result = await pool.query('delete from posts where id = $1;', [id]);
      if (result.rowCount === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Post not found' } });
        return;
      }
      res.status(204).send();
    } catch {
      res.status(500).json({ error: { code: 'DB_ERROR', message: 'Failed to delete post' } });
    }
  })();
});

app.post('/auth/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'Email and password required' } });
    return;
  }
  try {
    const result = await pool.query('select id, email, password_hash, is_admin from users where email = $1 limit 1;', [email]);
    const user = result.rows[0];
    if (!user) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
      return;
    }
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
      return;
    }
    const token = generateToken({ userId: user.id, email: user.email, isAdmin: user.is_admin });
    res.cookie('token', token, { 
      httpOnly: true, 
      secure: process.env.NODE_ENV === 'production', 
      sameSite: 'lax', 
      maxAge: 24 * 60 * 60 * 1000 
    });
    res.json({ ok: true, user: { id: user.id, email: user.email, isAdmin: user.is_admin } });
  } catch {
    res.status(500).json({ error: { code: 'DB_ERROR', message: 'Database error' } });
  }
});

app.post('/auth/logout', (_req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

app.post('/uploads', requireAuth, requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'No file uploaded' } });
    return;
  }
  const fileUrl = (req.file as any).location;
  res.status(201).json({ url: fileUrl });
});

app.get('/auth/me', requireAuth, (req, res) => {
  res.json({ user: (req as any).user });
});

app.get('/admin/ping', requireAuth, requireAdmin, (_req, res) => {
  res.json({ ok: true, message: 'pong' });
});

