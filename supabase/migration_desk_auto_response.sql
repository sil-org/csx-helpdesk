-- Per-desk auto-response, sent once by helpdesk-inbound when a brand-new
-- ticket is first created (SETUP.md "Auto-response").
--
-- Run this whole script once in the Supabase SQL editor, on a project that
-- already has schema_helpdesk.sql. It is complete and safe to run again.
-- Fresh setups do not need this file: schema_helpdesk.sql already includes it.

alter table helpdesk.desk_settings add column if not exists auto_response_html text;
comment on column helpdesk.desk_settings.auto_response_html is
  'HTML emailed to the reporter when their ticket is first created. [Name] and [#TICKET-ID] are replaced before sending. Null = no auto-response for this desk.';
