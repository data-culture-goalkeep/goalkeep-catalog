-- The catalog page reads entity records and opportunity-to-project matches live (read only).
grant select on knowledge.project_entity, knowledge.opportunity_match to authenticated;
revoke all on knowledge.project_entity, knowledge.opportunity_match from anon;
drop policy if exists entity_read on knowledge.project_entity;
create policy entity_read on knowledge.project_entity for select to authenticated using ((select knowledge_private.is_editor()));
drop policy if exists match_read on knowledge.opportunity_match;
create policy match_read on knowledge.opportunity_match for select to authenticated using ((select knowledge_private.is_editor()));
