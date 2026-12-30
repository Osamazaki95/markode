// The whole database in one place. Safe to run more than once.
export const SCHEMA = `
create table if not exists users (
  id serial primary key,
  role text not null default 'client',
  name text not null default '',
  email text unique,
  phone text not null default '',
  business text not null default '',
  pass text,
  lang text not null default 'ar',
  tries int not null default 0,
  locked_until timestamptz,
  created timestamptz not null default now()
);
create table if not exists sessions (
  id text primary key,
  user_id int not null references users(id) on delete cascade,
  expires timestamptz not null
);
create table if not exists links (
  id text primary key,
  kind text not null,
  user_id int not null references users(id) on delete cascade,
  tries int not null default 0,
  expires timestamptz not null
);
create table if not exists requests (
  id serial primary key,
  user_id int references users(id) on delete set null,
  kind text not null default 'quote',
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  business text not null default '',
  info jsonb not null default '{}',
  body text not null default '',
  status text not null default 'new',
  created timestamptz not null default now()
);
create table if not exists quotes (
  id serial primary key,
  token text unique not null,
  request_id int not null references requests(id) on delete cascade,
  items jsonb not null,
  total int not null,
  handover text not null default '',
  notes text not null default '',
  status text not null default 'sent',
  created timestamptz not null default now()
);
create table if not exists bookings (
  id serial primary key,
  user_id int references users(id) on delete set null,
  day text not null,
  hour text not null,
  how text not null,
  name text not null default '',
  phone text not null,
  created timestamptz not null default now(),
  unique (day, hour)
);
create table if not exists projects (
  id serial primary key,
  client_id int not null references users(id) on delete cascade,
  name text not null,
  stage int not null default 0,
  value int not null default 0,
  handover text not null default '',
  created timestamptz not null default now()
);
create table if not exists tasks (
  id serial primary key,
  project_id int not null references projects(id) on delete cascade,
  title text not null,
  done_at timestamptz,
  created timestamptz not null default now()
);
create table if not exists files (
  id serial primary key,
  client_id int references users(id) on delete cascade,
  project_id int references projects(id) on delete cascade,
  request_id int references requests(id) on delete cascade,
  by_team boolean not null default false,
  name text not null,
  type text not null default 'application/octet-stream',
  size int not null,
  data bytea not null,
  created timestamptz not null default now()
);
create table if not exists approvals (
  id serial primary key,
  project_id int not null references projects(id) on delete cascade,
  file_id int references files(id) on delete set null,
  title text not null,
  note text not null default '',
  status text not null default 'waiting',
  reply text not null default '',
  created timestamptz not null default now()
);
create table if not exists invoices (
  id serial primary key,
  client_id int not null references users(id) on delete cascade,
  project_id int references projects(id) on delete set null,
  title text not null,
  amount int not null,
  due text not null,
  status text not null default 'waiting',
  method text not null default '',
  ref text not null default '',
  paid_at timestamptz,
  reminded_at timestamptz,
  created timestamptz not null default now()
);
create table if not exists messages (
  id serial primary key,
  client_id int not null references users(id) on delete cascade,
  by_team boolean not null,
  body text not null default '',
  file_id int references files(id) on delete set null,
  read boolean not null default false,
  created timestamptz not null default now()
);
create table if not exists notes (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  kind text not null,
  ref int,
  text text not null default '',
  read boolean not null default false,
  created timestamptz not null default now()
);
create table if not exists settings (key text primary key, value text not null);
create table if not exists hits (key text not null, at timestamptz not null default now());
create index if not exists hits_key on hits (key, at);

create table if not exists shops (
  id text primary key,
  pin text not null default '1234',
  next_no int not null default 1001,
  created timestamptz not null default now()
);
create table if not exists items (
  id serial primary key,
  shop_id text not null references shops(id) on delete cascade,
  en text not null, ar text not null,
  price int not null,
  qty int not null,
  code text not null default '',
  low int not null default 4,
  gone boolean not null default false
);
create table if not exists shifts (
  id serial primary key,
  shop_id text not null references shops(id) on delete cascade,
  float int not null,
  counted int,
  note text not null default '',
  opened timestamptz not null default now(),
  closed timestamptz
);
create table if not exists held (
  id serial primary key,
  shop_id text not null references shops(id) on delete cascade,
  lines jsonb not null,
  created timestamptz not null default now()
);
create table if not exists sales (
  id serial primary key,
  shop_id text not null references shops(id) on delete cascade,
  shift_id int references shifts(id) on delete set null,
  no int not null,
  lines jsonb not null,
  total int not null,
  refunded int not null default 0,
  method text not null,
  got int not null default 0,
  customer text not null default '',
  created timestamptz not null default now()
);
create table if not exists refunds (
  id serial primary key,
  shop_id text not null references shops(id) on delete cascade,
  shift_id int references shifts(id) on delete set null,
  sale_id int references sales(id) on delete cascade,
  amount int not null,
  created timestamptz not null default now()
);
`
