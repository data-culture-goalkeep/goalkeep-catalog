-- Catalog editing for Goalkeep PMs: Google sign-in with a goalkeep.net or goalkeep.org account,
-- read and edit (no delete) on the catalog tables, every edit logged with old and new value.

create schema if not exists knowledge_private;
revoke all on schema knowledge_private from public, anon, authenticated;
grant usage on schema knowledge_private to authenticated;

-- Who may use the catalog: signed in through Google with a Goalkeep address.
create or replace function knowledge_private.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (auth.jwt() ->> 'email') ~* '@goalkeep\.(net|org)$'
    and ((auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
         or coalesce((auth.jwt() -> 'app_metadata' -> 'providers') ? 'google', false)),
    false)
$$;
grant execute on function knowledge_private.is_editor() to authenticated;

-- Opportunity gets the same review stamp and touch as projects.
alter table knowledge.opportunity add column if not exists reviewed_by text;
alter table knowledge.opportunity add column if not exists reviewed_at timestamptz;

create or replace function knowledge_private.touch() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists trg_opportunity_touch on knowledge.opportunity;
create trigger trg_opportunity_touch before update on knowledge.opportunity
  for each row execute function knowledge_private.touch();

-- Review stamp: set by the database from the signed-in user, never by the page.
create or replace function knowledge_private.stamp_review() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.review_status is distinct from old.review_status then
    if new.review_status = 'approved' then
      new.reviewed_by := coalesce(auth.jwt() ->> 'email', current_user);
      new.reviewed_at := now();
    else
      new.reviewed_by := null; new.reviewed_at := null;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_project_catalog_review on knowledge.project_catalog;
create trigger trg_project_catalog_review before update of review_status on knowledge.project_catalog
  for each row execute function knowledge_private.stamp_review();
drop trigger if exists trg_opportunity_review on knowledge.opportunity;
create trigger trg_opportunity_review before update of review_status on knowledge.opportunity
  for each row execute function knowledge_private.stamp_review();

-- Change log
create table if not exists knowledge.edit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text not null,
  field text not null,
  old_value jsonb,
  new_value jsonb,
  edited_by text not null,
  edited_at timestamptz not null default now()
);
create index if not exists edit_log_record_idx on knowledge.edit_log (table_name, record_id, edited_at desc);
alter table knowledge.edit_log enable row level security;

-- TG_ARGV[0] = id column, the rest = logged fields
create or replace function knowledge_private.log_edits() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb := to_jsonb(old); n jsonb := to_jsonb(new); i int;
        who text := coalesce(auth.jwt() ->> 'email', current_user);
begin
  for i in 1 .. tg_nargs - 1 loop
    if (o -> tg_argv[i]) is distinct from (n -> tg_argv[i]) then
      insert into knowledge.edit_log (table_name, record_id, field, old_value, new_value, edited_by)
      values (tg_table_name, n ->> tg_argv[0], tg_argv[i], o -> tg_argv[i], n -> tg_argv[i], who);
    end if;
  end loop;
  return null;
end $$;

drop trigger if exists trg_project_catalog_log on knowledge.project_catalog;
create trigger trg_project_catalog_log after update on knowledge.project_catalog
  for each row execute function knowledge_private.log_edits('wms_project_id',
    'summary','client_context','engagement_story','scope_changes','client_feedback','outcomes_reported','challenges_lessons',
    'domains','service_lines','methods','tools','beneficiary_groups','key_deliverables','delivery_outcome','review_status');
drop trigger if exists trg_opportunity_log on knowledge.opportunity;
create trigger trg_opportunity_log after update on knowledge.opportunity
  for each row execute function knowledge_private.log_edits('wms_opportunity_id',
    'need_summary','approach_summary','decision_history','outputs_proposed',
    'domains','service_lines','beneficiary_groups','geographies','proposal_files','review_status');

-- Static parts of the catalog page (entity records, links, labels), rebuilt by Claude; chunks under 2 MB.
create table if not exists knowledge.catalog_snapshot (
  seq int primary key,
  built_at timestamptz not null default now(),
  chunk text not null
);
alter table knowledge.catalog_snapshot enable row level security;

-- Grants: read, column-limited update, no insert or delete from the page.
grant usage on schema knowledge to authenticated;
grant select on knowledge.project_catalog, knowledge.opportunity, knowledge.taxonomy_term,
  knowledge.edit_log, knowledge.catalog_snapshot to authenticated;
grant update (summary, client_context, engagement_story, scope_changes, client_feedback, outcomes_reported, challenges_lessons,
  domains, service_lines, methods, tools, beneficiary_groups, key_deliverables, delivery_outcome, review_status)
  on knowledge.project_catalog to authenticated;
grant update (need_summary, approach_summary, decision_history, outputs_proposed,
  domains, service_lines, beneficiary_groups, geographies, proposal_files, review_status)
  on knowledge.opportunity to authenticated;
revoke all on knowledge.project_catalog, knowledge.opportunity, knowledge.taxonomy_term,
  knowledge.edit_log, knowledge.catalog_snapshot from anon;

-- Policies
drop policy if exists catalog_read on knowledge.project_catalog;
create policy catalog_read on knowledge.project_catalog for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists catalog_edit on knowledge.project_catalog;
create policy catalog_edit on knowledge.project_catalog for update to authenticated
  using ((select knowledge_private.is_editor())) with check ((select knowledge_private.is_editor()));
drop policy if exists opportunity_read on knowledge.opportunity;
create policy opportunity_read on knowledge.opportunity for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists opportunity_edit on knowledge.opportunity;
create policy opportunity_edit on knowledge.opportunity for update to authenticated
  using ((select knowledge_private.is_editor())) with check ((select knowledge_private.is_editor()));
drop policy if exists taxonomy_read on knowledge.taxonomy_term;
create policy taxonomy_read on knowledge.taxonomy_term for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists edit_log_read on knowledge.edit_log;
create policy edit_log_read on knowledge.edit_log for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists snapshot_read on knowledge.catalog_snapshot;
create policy snapshot_read on knowledge.catalog_snapshot for select to authenticated using ((select knowledge_private.is_editor()));
