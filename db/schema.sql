create table if not exists settings (k text primary key, v text not null);
create table if not exists sticker_settings (
  user_id text primary key,
  settings jsonb not null,
  updated_at timestamptz not null default now());
create table if not exists history (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('text','media','channel')),
  label text not null, target text not null,
  status text not null check (status in ('success','failed','processing')),
  error text, at timestamptz not null default now());
