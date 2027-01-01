-- Short descriptions of each deliverable's output, written by Claude from the file (or from the name when no file exists).
alter table knowledge.deliverable add column if not exists description text;
alter table knowledge.deliverable add column if not exists takeaways jsonb not null default '[]'::jsonb;
alter table knowledge.deliverable add column if not exists description_source text check (description_source in ('file', 'name_only', 'staff'));
alter table knowledge.deliverable add column if not exists described_at timestamptz;
-- 'drive_search': Claude found the file by searching the project's Drive folder (Jan 2027 pass).
alter table knowledge.deliverable drop constraint if exists deliverable_link_origin_check;
alter table knowledge.deliverable add constraint deliverable_link_origin_check check (link_origin in ('wms', 'drive_index', 'catalog_match', 'drive_search'));
