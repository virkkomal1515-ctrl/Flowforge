-- Each visitor works in a private workspace, identified by a random id in an HTTP-only cookie.
-- Rows created before this migration have no workspace, so no visitor can see them.
alter table public.workflows
  add column if not exists workspace_id uuid;

create index if not exists workflows_workspace_updated_at_idx
  on public.workflows (workspace_id, updated_at desc);

-- Only the server's secret key may reach this table through the Supabase Data API.
alter table public.workflows enable row level security;
revoke all on public.workflows from anon, authenticated;
grant select, insert, update, delete on public.workflows to service_role;
