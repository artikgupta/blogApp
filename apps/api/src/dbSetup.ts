import 'dotenv/config';
import { pool } from './db';

async function main() {
  await pool.query(`
    create table if not exists posts (
      id uuid primary key default gen_random_uuid(),
      slug text unique,
      title text not null,
      body text not null,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
  `);

  await pool.query(`
    alter table posts add column if not exists slug text;
    update posts set slug = substring(lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g')) from 1 for 40) || '-' || substr(id::text, 1, 8) where slug is null;
    alter table posts alter column slug set not null;
    alter table posts drop constraint if exists posts_slug_key;
    alter table posts add constraint posts_slug_key unique (slug);

    alter table posts add column if not exists tags text[] not null default '{}';
    alter table posts add column if not exists published boolean not null default true;
  `);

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


  // Ensure updated_at stays current on updates (optional but useful)
  await pool.query(`
    create or replace function set_updated_at()
    returns trigger as $$
    begin
      new.updated_at = now();
      return new;
    end;
    $$ language plpgsql;
  `);

  await pool.query(`
    do $$
    begin
      if not exists (
        select 1 from pg_trigger where tgname = 'posts_set_updated_at'
      ) then
        create trigger posts_set_updated_at
        before update on posts
        for each row
        execute function set_updated_at();
      end if;
    end
    $$;
  `);

  const { rows } = await pool.query<{ count: string }>('select count(*)::text as count from posts;');
  if (Number(rows[0]?.count ?? '0') === 0) {
    await pool.query(
      `insert into posts (slug, title, body, tags, published) values
        ($1, $2, $3, $4, $5),
        ($6, $7, $8, $9, $10),
        ($11, $12, $13, $14, $15);`,
      [
        'hello-blogapp-seed1',
        'Hello BlogApp',
        'This is your first local seeded post.',
        ['Updates', 'Welcome'],
        true,
        'second-post-seed2',
        'Second post',
        'Another example local seeded post.',
        ['Thoughts'],
        false,
        'tech-notes-seed3',
        'Tech notes',
        'Write about React, Express, and PostgreSQL here.',
        ['React', 'PostgreSQL'],
        true,
      ],
    );
  }

  const { rows: userRows } = await pool.query<{ count: string }>('select count(*)::text as count from users;');
  if (Number(userRows[0]?.count ?? '0') === 0) {
    const bcrypt = await import('bcrypt');
    const hash = await bcrypt.hash('password', 10);
    await pool.query(
      `insert into users (email, password_hash, is_admin) values ($1, $2, true);`,
      ['admin@example.com', hash]
    );
  }
}

main()
  .then(() => {
    // eslint-disable-next-line no-console
    console.log('DB setup complete.');
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });

