-- How well the IDS model fits opportunities that didn't become projects.
-- Agents read each opportunity's proposal and call notes (checks of 24 and 25 Dec 2026) and listed every kind of
-- record the client's system would have kept, then rated how well each fits the model.
-- Read only in the KMS, with the same access as project_entity.

create table if not exists knowledge.opportunity_model_check (
  check_key text primary key,
  wms_opportunity_ids bigint[] not null,
  project_kind text,
  fit text not null check (fit in ('fits', 'partly', 'no')),
  why text,
  relationship_gaps text[] not null default '{}',
  check_pass smallint not null,
  checked_on date not null,
  created_at timestamptz not null default now()
);
comment on table knowledge.opportunity_model_check is 'One row per opportunity (or group of duplicate opportunities) checked against the IDS model.';

create table if not exists knowledge.opportunity_entity (
  id bigint generated always as identity primary key,
  check_key text not null references knowledge.opportunity_model_check (check_key),
  client_entity_name text not null,
  description text,
  grain text,
  key_fields text[] not null default '{}',
  fit_at_check text not null check (fit_at_check in ('exact', 'partial', 'none')),
  gap_note text,
  type_at_check text,
  proposed_type text,
  ids_type text,
  ids_fit text not null check (ids_fit in ('exact', 'partial', 'none', 'app', 'out_of_scope')),
  created_at timestamptz not null default now()
);
comment on table knowledge.opportunity_entity is 'Each kind of record an opportunity would have kept, the type it was matched to when checked, and the ids table it sits in now.';
comment on column knowledge.opportunity_entity.ids_fit is 'exact or partial: fits an ids table; none: no table yet; app: handled by the app (attachments, role access); out_of_scope: left out on purpose (sales CRM, grant portfolios).';
create index if not exists opportunity_entity_check_key_idx on knowledge.opportunity_entity (check_key);
create index if not exists opportunity_entity_ids_type_idx on knowledge.opportunity_entity (ids_type);

alter table knowledge.opportunity_model_check enable row level security;
alter table knowledge.opportunity_entity enable row level security;
grant select on knowledge.opportunity_model_check, knowledge.opportunity_entity to authenticated;
revoke all on knowledge.opportunity_model_check, knowledge.opportunity_entity from anon;
drop policy if exists model_check_read on knowledge.opportunity_model_check;
create policy model_check_read on knowledge.opportunity_model_check for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists opp_entity_read on knowledge.opportunity_entity;
create policy opp_entity_read on knowledge.opportunity_entity for select to authenticated using ((select knowledge_private.is_editor()));
