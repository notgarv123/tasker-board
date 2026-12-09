-- =====================================================================
-- Task Board schema (Supabase / Postgres)
-- Run this whole file once in the Supabase SQL Editor.
-- Every table has Row Level Security on. Each guest (anonymous user)
-- can only read and write rows where user_id = their own auth.uid().
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  number      integer not null,                       -- per-user key, shown as RFC-12
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  description text check (char_length(description) <= 5000),
  status      text not null default 'todo'
              check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority    text not null default 'normal'
              check (priority in ('low', 'normal', 'high')),
  due_date    date,
  position    double precision not null default 0,    -- order inside a column
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, number)
);

create table if not exists public.team_members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  color      text not null default '#6E5DC6' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.labels (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 30),
  color      text not null default '#579DFF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);
create unique index if not exists labels_user_name_key on public.labels (user_id, lower(name));

-- A task can have several assignees and several labels (many-to-many).
create table if not exists public.task_assignees (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  member_id  uuid not null references public.team_members (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, member_id)
);

create table if not exists public.task_labels (
  task_id    uuid not null references public.tasks (id) on delete cascade,
  label_id   uuid not null references public.labels (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, label_id)
);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

-- Written only by the triggers below; users can read it but not write it.
create table if not exists public.activity_log (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  action     text not null,
  meta       jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists tasks_user_idx          on public.tasks (user_id, status, position);
create index if not exists team_members_user_idx   on public.team_members (user_id);
create index if not exists labels_user_idx         on public.labels (user_id);
create index if not exists task_assignees_user_idx on public.task_assignees (user_id);
create index if not exists task_assignees_member_idx on public.task_assignees (member_id);
create index if not exists task_labels_user_idx    on public.task_labels (user_id);
create index if not exists task_labels_label_idx   on public.task_labels (label_id);
create index if not exists comments_task_idx       on public.comments (task_id, created_at);
create index if not exists activity_task_idx       on public.activity_log (task_id, created_at);

-- ---------------------------------------------------------------------
-- Row Level Security
-- (select auth.uid()) is wrapped in a subquery so Postgres runs it once
-- per query instead of once per row.
-- ---------------------------------------------------------------------

alter table public.tasks          enable row level security;
alter table public.team_members   enable row level security;
alter table public.labels         enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_labels    enable row level security;
alter table public.comments       enable row level security;
alter table public.activity_log   enable row level security;

drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own members" on public.team_members;
create policy "own members" on public.team_members
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own labels" on public.labels;
create policy "own labels" on public.labels
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Link rows: the user must own the row AND both things being linked,
-- so nobody can attach their member or label to someone else's task.
drop policy if exists "own task assignees" on public.task_assignees;
create policy "own task assignees" on public.task_assignees
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.team_members m where m.id = member_id and m.user_id = (select auth.uid()))
  );

drop policy if exists "own task labels" on public.task_labels;
create policy "own task labels" on public.task_labels
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
    and exists (select 1 from public.labels l where l.id = label_id and l.user_id = (select auth.uid()))
  );

drop policy if exists "own comments read" on public.comments;
create policy "own comments read" on public.comments
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "own comments insert" on public.comments;
create policy "own comments insert" on public.comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.tasks t where t.id = task_id and t.user_id = (select auth.uid()))
  );

drop policy if exists "own comments delete" on public.comments;
create policy "own comments delete" on public.comments
  for delete to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "own activity read" on public.activity_log;
create policy "own activity read" on public.activity_log
  for select to authenticated
  using (user_id = (select auth.uid()));
-- No insert/update/delete policy on activity_log: only triggers write to it.

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- Give each new task the next number for that user (RFC-1, RFC-2, ...).
create or replace function public.set_task_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- lock per user so two fast inserts can't get the same number
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));
  select coalesce(max(number), 0) + 1 into new.number
  from public.tasks where user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists tasks_set_number on public.tasks;
create trigger tasks_set_number
  before insert on public.tasks
  for each row execute function public.set_task_number();

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- Activity log for task changes. Position-only moves are not logged.
create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'created', jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.title is distinct from old.title then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'due_date', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.description is distinct from old.description then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'description', '{}'::jsonb);
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_log_activity on public.tasks;
create trigger tasks_log_activity
  after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- Assign / unassign. The "task still exists" check skips the rows that get
-- removed when a whole task (or member) is deleted.
create or replace function public.log_assignee_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec    record;
  m_name text;
begin
  if tg_op = 'INSERT' then rec := new; else rec := old; end if;
  if not exists (select 1 from public.tasks where id = rec.task_id) then
    return null;
  end if;
  select name into m_name from public.team_members where id = rec.member_id;
  if m_name is null then
    return null;
  end if;
  insert into public.activity_log (task_id, user_id, action, meta)
  values (rec.task_id, rec.user_id,
          case when tg_op = 'INSERT' then 'assigned' else 'unassigned' end,
          jsonb_build_object('name', m_name));
  return null;
end;
$$;

drop trigger if exists task_assignees_log on public.task_assignees;
create trigger task_assignees_log
  after insert or delete on public.task_assignees
  for each row execute function public.log_assignee_activity();

create or replace function public.log_label_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rec    record;
  l_name text;
begin
  if tg_op = 'INSERT' then rec := new; else rec := old; end if;
  if not exists (select 1 from public.tasks where id = rec.task_id) then
    return null;
  end if;
  select name into l_name from public.labels where id = rec.label_id;
  if l_name is null then
    return null;
  end if;
  insert into public.activity_log (task_id, user_id, action, meta)
  values (rec.task_id, rec.user_id,
          case when tg_op = 'INSERT' then 'labeled' else 'unlabeled' end,
          jsonb_build_object('name', l_name));
  return null;
end;
$$;

drop trigger if exists task_labels_log on public.task_labels;
create trigger task_labels_log
  after insert or delete on public.task_labels
  for each row execute function public.log_label_activity();

-- Trigger functions should never be called directly through the API.
revoke execute on function public.set_task_number()       from public, anon, authenticated;
revoke execute on function public.log_task_activity()     from public, anon, authenticated;
revoke execute on function public.log_assignee_activity() from public, anon, authenticated;
revoke execute on function public.log_label_activity()    from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Matchday features: fixtures, squad availability, task -> match link
-- ---------------------------------------------------------------------

create table if not exists public.matches (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  opponent    text not null check (char_length(btrim(opponent)) between 1 and 60),
  kickoff     timestamptz not null,
  home        boolean not null default true,
  competition text check (char_length(competition) <= 40),
  venue       text check (char_length(venue) <= 80),
  created_at  timestamptz not null default now()
);
create index if not exists matches_user_idx on public.matches (user_id, kickoff);

create table if not exists public.players (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  number      smallint check (number between 0 and 99),
  position    text not null default 'MID' check (position in ('GK', 'DEF', 'MID', 'FWD')),
  status      text not null default 'fit' check (status in ('fit', 'doubtful', 'injured', 'suspended')),
  note        text check (char_length(note) <= 120),
  return_date date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists players_user_idx on public.players (user_id);

-- A task can belong to one match (e.g. "Starting XI vs Harbor City").
alter table public.tasks add column if not exists match_id uuid references public.matches (id) on delete set null;
create index if not exists tasks_match_idx on public.tasks (match_id);

alter table public.matches enable row level security;
alter table public.players enable row level security;

drop policy if exists "own matches" on public.matches;
create policy "own matches" on public.matches
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "own players" on public.players;
create policy "own players" on public.players
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Tighten the task policy: a task may only point at the guest's own match.
drop policy if exists "own tasks" on public.tasks;
create policy "own tasks" on public.tasks
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      match_id is null
      or exists (select 1 from public.matches m where m.id = match_id and m.user_id = (select auth.uid()))
    )
  );

drop trigger if exists players_touch_updated_at on public.players;
create trigger players_touch_updated_at
  before update on public.players
  for each row execute function public.touch_updated_at();

-- Same activity function as above, plus a line when the linked match changes.
create or replace function public.log_task_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'created', jsonb_build_object('status', new.status));
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  if new.title is distinct from old.title then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.due_date is distinct from old.due_date then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'due_date', jsonb_build_object('from', old.due_date, 'to', new.due_date));
  end if;
  if new.description is distinct from old.description then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'description', '{}'::jsonb);
  end if;
  if new.match_id is distinct from old.match_id then
    insert into public.activity_log (task_id, user_id, action, meta)
    values (new.id, new.user_id, 'match', jsonb_build_object(
      'name', (select opponent from public.matches where id = new.match_id)));
  end if;
  return new;
end;
$$;
revoke execute on function public.log_task_activity() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Live sync: stream changes to the browser with Supabase Realtime.
-- Realtime checks the same RLS policies, so a guest only receives their
-- own rows. Skipped automatically where the publication doesn't exist.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  -- Skip if the publication is missing, or already covers every table.
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime' and not puballtables) then
    foreach t in array array['tasks', 'task_assignees', 'task_labels', 'team_members', 'labels', 'matches', 'players'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Table privileges
-- Newer Supabase projects don't grant API access to tables created in
-- SQL, so grant it here. RLS above still limits every row to its owner.
-- activity_log is read-only: only the triggers write to it.
-- ---------------------------------------------------------------------
grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.tasks,
  public.team_members,
  public.labels,
  public.task_assignees,
  public.task_labels,
  public.comments,
  public.matches,
  public.players
to authenticated;

grant select on public.activity_log to authenticated;

notify pgrst, 'reload schema';
