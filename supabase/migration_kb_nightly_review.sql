-- The nightly learning-loop job's data (spec section 11, build order item
-- 7c/7d): corpus_proposals, a dedup/review-tracking column on ticket_drafts,
-- and the RPC a desk admin uses to approve, reject or mark a proposal
-- applied. The job itself is the kb-nightly-review edge function.
--
-- Run this whole script once in the Supabase SQL editor, on a project that
-- already has migration_kb_learning_loop.sql (or schema_helpdesk.sql from
-- after that). It is complete (not a diff) and safe to run again. Fresh
-- setups do not need this file: schema_helpdesk.sql already includes it.
--
-- One-time setup after running this (SETUP.md "Nightly knowledge-base
-- review"): deploy kb-nightly-review and schedule it with pg_cron, same
-- Vault secret as the daily KB refresh (helpdesk_kb_refresh_secret) — nothing
-- new to configure there.
--
-- Not built here or anywhere yet: the other learning-loop signal, the
-- on-resolve "Covered / Wrong or out of date / Missing" KB rating (spec
-- section 11). This job only reads the draft-versus-sent signal
-- (ticket_drafts.outcome, already captured by record_draft_outcome), and
-- there is no Admin review-queue screen yet — decide_corpus_proposal (below)
-- is callable today from the SQL editor or a future screen either way.

-- So the nightly job never re-classifies the same diff twice: set once it
-- has been looked at (whatever the outcome), never cleared.
alter table helpdesk.ticket_drafts add column if not exists reviewed_for_learning_at timestamptz;

-- One proposed knowledge-base change, always reviewed by a person before
-- anything in the Doc itself changes (spec section 11). kind/origin/status
-- match the spec's table exactly; source_ticket_ids are ticket ids (not
-- numbers), looked up when the proposal is shown, so a ticket number never
-- has to be guessed or duplicated here. comment_id is the Doc comment (if
-- any) the proposal was delivered in — the service account only has
-- commenter access to each desk's Doc, so this never lets it edit the Doc.
create table if not exists helpdesk.corpus_proposals (
  id uuid primary key default gen_random_uuid(),
  desk_id uuid not null references helpdesk.desks(id) on delete cascade,
  kind text not null check (kind in ('new', 'amend')),
  target_entry_ref text,
  proposed_text text not null,
  source_ticket_ids uuid[] not null default '{}',
  origin text not null check (origin in ('on_resolve_rating', 'nightly_digest', 'draft_diff')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'applied')),
  proposed_by uuid references public.profiles(id),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  applied_at timestamptz,
  comment_id text,
  created_at timestamptz not null default now()
);
create index if not exists corpus_proposals_desk_id_idx on helpdesk.corpus_proposals(desk_id, status);

alter table helpdesk.corpus_proposals enable row level security;

drop policy if exists corpus_proposals_select on helpdesk.corpus_proposals;
create policy corpus_proposals_select on helpdesk.corpus_proposals for select to authenticated
  using (helpdesk.is_desk_agent(desk_id));

grant select on helpdesk.corpus_proposals to authenticated;
grant all on helpdesk.corpus_proposals to service_role;

-- A desk admin approves, rejects, or (after pasting the approved text into
-- the Doc by hand) marks a proposal applied. A function rather than a column
-- grant, same reasoning as record_draft_outcome: it enforces who may call it
-- and what transition is legal, instead of trusting the client with raw
-- update access to status/reviewed_by/reviewed_at.
create or replace function helpdesk.decide_corpus_proposal(p_id uuid, p_status text, p_proposed_text text default null)
returns helpdesk.corpus_proposals
language plpgsql security definer set search_path = helpdesk, public as $$
declare
  v helpdesk.corpus_proposals;
begin
  select * into v from helpdesk.corpus_proposals where id = p_id;
  if not found or not helpdesk.is_desk_admin(v.desk_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if p_status not in ('approved', 'rejected', 'applied') then
    raise exception 'p_status must be approved, rejected or applied' using errcode = '22023';
  end if;
  if p_status in ('approved', 'rejected') and v.status <> 'pending' then
    raise exception 'only a pending proposal can be approved or rejected' using errcode = '22023';
  end if;
  if p_status = 'applied' and v.status not in ('pending', 'approved') then
    raise exception 'only a pending or approved proposal can be marked applied' using errcode = '22023';
  end if;

  update helpdesk.corpus_proposals
  set status = p_status,
      proposed_text = coalesce(p_proposed_text, proposed_text),
      reviewed_by = case when p_status in ('approved', 'rejected') then public.current_profile_id() else reviewed_by end,
      reviewed_at = case when p_status in ('approved', 'rejected') then now() else reviewed_at end,
      applied_at = case when p_status = 'applied' then now() else applied_at end
  where id = p_id
  returning * into v;
  return v;
end $$;
revoke all on function helpdesk.decide_corpus_proposal(uuid, text, text) from public;
grant execute on function helpdesk.decide_corpus_proposal(uuid, text, text) to authenticated, service_role;

-- ── Nightly schedule ──────────────────────────────────────────────────────
-- Same Vault secret as the daily KB refresh (helpdesk_kb_refresh_secret); see
-- that job's one-time setup note in schema_helpdesk.sql. Runs after the KB
-- refresh (3:17) so target_entry_ref matching sees today's Doc content, and
-- before the purge job (3:41).
-- Project-specific: the URL below is this Supabase project's.

select cron.unschedule(jobid) from cron.job where jobname = 'helpdesk-kb-nightly-review';

select cron.schedule(
  'helpdesk-kb-nightly-review',
  '35 3 * * *',
  $cron$
  select net.http_post(
    url := 'https://lxomebvymgolbzgkxqgu.supabase.co/functions/v1/kb-nightly-review',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-helpdesk-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'helpdesk_kb_refresh_secret')
    ),
    body := '{}'::jsonb
  );
  $cron$
);
