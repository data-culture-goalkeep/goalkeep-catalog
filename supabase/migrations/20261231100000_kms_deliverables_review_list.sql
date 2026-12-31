-- KMS: Deliverables and Review list tabs.
-- Signed-in Goalkeep staff (knowledge_private.is_editor()) can read deliverables, review items and the team directory,
-- and can change only who a review item is assigned to, its status and its note. Every change goes to knowledge.edit_log.
-- Approved by Swapneel on 31 Dec 2026.

-- 1. Team directory: names and work emails only (public.team_members holds pay, PAN and contact details and stays closed).
create table if not exists knowledge.team_member (
  id bigint generated always as identity primary key,
  name text not null,
  known_as text not null,                 -- the name WMS shows as project manager, e.g. 'Jishnu'
  email text unique,                      -- work email; null for people who have left
  is_active boolean not null default true,
  wms_team_member_id integer references public.team_members(id),  -- link to the WMS roster once it is loaded here
  created_at timestamptz not null default now()
);
create unique index if not exists team_member_known_as_idx on knowledge.team_member (lower(known_as));
alter table knowledge.team_member enable row level security;

-- 2. Project manager of each cataloged project, for default assignment.
create table if not exists knowledge.project_pm (
  wms_project_id integer primary key,
  team_member_id bigint not null references knowledge.team_member(id)
);
alter table knowledge.project_pm enable row level security;

-- 3. Review item: assignee, note, last change.
alter table knowledge.review_item add column if not exists assigned_to_id bigint references knowledge.team_member(id);
alter table knowledge.review_item add column if not exists note text;
alter table knowledge.review_item add column if not exists updated_at timestamptz;
alter table knowledge.review_item add column if not exists updated_by text;
create index if not exists review_item_assigned_idx on knowledge.review_item (assigned_to_id);
create index if not exists review_item_project_idx on knowledge.review_item (wms_project_id);

create or replace function knowledge_private.touch_review_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.jwt() ->> 'email', current_user);
  return new;
end $$;
drop trigger if exists trg_review_item_touch on knowledge.review_item;
create trigger trg_review_item_touch before update on knowledge.review_item
  for each row execute function knowledge_private.touch_review_item();

drop trigger if exists trg_review_item_log on knowledge.review_item;
create trigger trg_review_item_log after update on knowledge.review_item
  for each row execute function knowledge_private.log_edits('id', 'assigned_to_id', 'status', 'note');

-- New project items go to the project's manager unless someone is named.
create or replace function knowledge_private.default_assignee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to_id is null and new.wms_project_id is not null then
    select pp.team_member_id into new.assigned_to_id
      from knowledge.project_pm pp join knowledge.team_member tm on tm.id = pp.team_member_id
     where pp.wms_project_id = new.wms_project_id and tm.is_active;
  end if;
  return new;
end $$;
drop trigger if exists trg_review_item_default_assignee on knowledge.review_item;
create trigger trg_review_item_default_assignee before insert on knowledge.review_item
  for each row execute function knowledge_private.default_assignee();

-- Only these statuses from the page.
alter table knowledge.review_item drop constraint if exists review_item_status_check;
alter table knowledge.review_item add constraint review_item_status_check
  check (status in ('open', 'in_progress', 'done', 'wont_fix', 'answered', 'applied', 'dismissed'));

-- 4. Grants: read; update of three review_item columns only; no insert or delete.
grant select on knowledge.deliverable, knowledge.review_item, knowledge.team_member, knowledge.project_pm to authenticated;
grant update (assigned_to_id, status, note) on knowledge.review_item to authenticated;
revoke all on knowledge.deliverable, knowledge.review_item, knowledge.team_member, knowledge.project_pm from anon;

drop policy if exists deliverable_read on knowledge.deliverable;
create policy deliverable_read on knowledge.deliverable for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists review_item_read on knowledge.review_item;
create policy review_item_read on knowledge.review_item for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists review_item_edit on knowledge.review_item;
create policy review_item_edit on knowledge.review_item for update to authenticated
  using ((select knowledge_private.is_editor())) with check ((select knowledge_private.is_editor()));
drop policy if exists team_member_read on knowledge.team_member;
create policy team_member_read on knowledge.team_member for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists project_pm_read on knowledge.project_pm;
create policy project_pm_read on knowledge.project_pm for select to authenticated using ((select knowledge_private.is_editor()));
