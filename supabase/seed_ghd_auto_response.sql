-- The Global IT Help Desk's (slug 'ghd') auto-response template (Admin >
-- Auto-response also edits this; this file just seeds the first version).
-- Run AFTER schema_helpdesk.sql (or migration_desk_auto_response.sql on an
-- existing project) and seed_pilot_desk.sql. Safe to re-run.
--
-- [Name] and [#TICKET-ID] are filled in by helpdesk-inbound at send time.
--
-- Sending is wired up and will fire for every new 'ghd' ticket, but while
-- this is being tried out, HELPDESK_AUTORESPONSE_TEST_RECIPIENT should be set
-- (supabase secrets set HELPDESK_AUTORESPONSE_TEST_RECIPIENT=kate_brenner@sil.org)
-- so every auto-response reaches Kate instead of the real reporter. Unset
-- that secret once this desk is ready for requesters to receive it for real
-- (see SETUP.md "Auto-response").

update helpdesk.desk_settings
set auto_response_html = $autoresponse$
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>SIL IT Help Desk — Ticket Received</title>
<style>
  body {
    margin: 0;
    padding: 24px 16px;
    background-color: #f4f2ed;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;
    color: #1a1a18;
  }
  .wrapper {
    max-width: 620px;
    margin: 0 auto;
    background: #ffffff;
    border-radius: 12px;
    border: 0.5px solid #d4d2ca;
    overflow: hidden;
  }
  .header {
    background: #1a3a5c;
    padding: 22px 28px 20px;
  }
  .header-label {
    margin: 0;
    font-size: 12px;
    color: #a0bcd8;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .header-title {
    margin: 5px 0 0;
    font-size: 20px;
    font-weight: 500;
    color: #ffffff;
  }
  .body {
    padding: 24px 28px;
  }
  p {
    margin: 0;
    line-height: 1.7;
  }
  .intro {
    font-size: 15px;
    margin-bottom: 6px;
  }
  .intro-sub {
    font-size: 14px;
    color: #5f5e5a;
    margin-bottom: 24px;
  }
  .section {
    border-top: 0.5px solid #d4d2ca;
    padding-top: 20px;
    margin-bottom: 20px;
  }
  .section-label {
    margin: 0 0 14px;
    font-size: 11px;
    font-weight: 500;
    color: #888780;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }
  .card {
    background: #f4f2ed;
    border-radius: 8px;
    border: 0.5px solid #d4d2ca;
    padding: 12px 16px;
    margin-bottom: 10px;
    display: flex;
    align-items: flex-start;
    gap: 12px;
  }
  .card:last-child {
    margin-bottom: 0;
  }
  .card-icon {
    font-size: 20px;
    margin-top: 1px;
    flex-shrink: 0;
  }
  .card-title {
    font-size: 14px;
    font-weight: 500;
    color: #1a1a18;
    margin-bottom: 3px;
  }
  .card-body {
    font-size: 13px;
    color: #5f5e5a;
    line-height: 1.6;
    margin-bottom: 0;
  }
  a.link-blue {
    color: #185FA5;
    text-decoration: none;
    font-size: 13px;
  }
  a.link-green {
    color: #0F6E56;
    text-decoration: none;
    font-size: 13px;
  }
  a.link-blue:hover, a.link-green:hover {
    text-decoration: underline;
  }
  .closing-box {
    background: #f4f2ed;
    border-radius: 8px;
    border: 0.5px solid #d4d2ca;
    padding: 14px 16px;
  }
  .closing-text {
    font-size: 13px;
    color: #5f5e5a;
    line-height: 1.7;
  }
  .closing-sig {
    font-size: 13px;
    color: #5f5e5a;
    margin-top: 8px !important;
  }
  .footer {
    background: #f4f2ed;
    padding: 14px 28px;
    border-top: 0.5px solid #d4d2ca;
  }
  .footer p {
    font-size: 12px;
    color: #888780;
  }
</style>
</head>
<body>

<div class="wrapper">

  <div class="header">
    <p class="header-label">SIL Global IT Help Desk</p>
    <p class="header-title">We received your request</p>
  </div>

  <div class="body">

    <p class="intro">Hi [Name],</p>
    <p class="intro-sub">Thanks for reaching out! Your ticket has been received and our team will follow up soon. In the meantime, you may be able to resolve your issue right away using the resources below.</p>

    <!-- SIL Staff Account -->
    <div class="section">
      <p class="section-label">SIL Staff account</p>

      <div class="card">
        <span class="card-icon" style="color: #185FA5;">🔓</span>
        <div>
          <p class="card-title">Forgot your password?</p>
          <a class="link-blue" href="https://sil-pw.iidp.net/#/password/forgot">Reset it here →</a>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #185FA5;">📱</span>
        <div>
          <p class="card-title">No 2-step verification method?</p>
          <p class="card-body">After entering your password, click <strong>More options</strong>, then <strong>I need help</strong>.</p>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #185FA5;">⚠️</span>
        <div>
          <p class="card-title">"There was a problem with that username or password"</p>
          <p class="card-body">Make sure your username is your full SIL email address. If it is, try resetting your password.</p>
          <a class="link-blue" href="https://sil-pw.iidp.net/#/password/forgot">Reset password →</a>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #185FA5;">💬</span>
        <div>
          <p class="card-title">Need live help with login?</p>
          <a class="link-blue" href="https://sil-logins-help.on.chipp.ai/">Chat with our login assistant →</a>
        </div>
      </div>

    </div>

    <!-- Other Common Topics -->
    <div class="section">
      <p class="section-label">Other common topics</p>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">🤖</span>
        <div>
          <p class="card-title">Requesting AI access</p>
          <a class="link-green" href="https://sites.google.com/sil.org/gtis-projects/request-forms/ai-access-request?authuser=0">Submit an AI access request →</a>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">🗄️</span>
        <div>
          <p class="card-title">CrashPlan backup issues</p>
          <p class="card-body">Email <a class="link-green" href="mailto:crashplan_admin@sil.org">crashplan_admin@sil.org</a></p>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">📖</span>
        <div>
          <p class="card-title">Paratext help</p>
          <p class="card-body">Email <a class="link-green" href="mailto:help@paratext.org">help@paratext.org</a></p>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">🌐</span>
        <div>
          <p class="card-title">Rev79 help</p>
          <p class="card-body">Email <a class="link-green" href="mailto:rev79_helpdesk@sil.org">rev79_helpdesk@sil.org</a></p>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">🧑‍💼</span>
        <div>
          <p class="card-title">Workday / HR systems help</p>
          <p class="card-body">Email <a class="link-green" href="mailto:hrsystemsupport@sil.org">hrsystemsupport@sil.org</a></p>
        </div>
      </div>

      <div class="card">
        <span class="card-icon" style="color: #0F6E56;">🏢</span>
        <div>
          <p class="card-title">Dallas ILC Helpdesk</p>
          <p class="card-body">Email <a class="link-green" href="mailto:helpdesk_dallas@sil.org">helpdesk_dallas@sil.org</a></p>
        </div>
      </div>

    </div>

    <!-- Closing -->
    <div class="closing-box">
      <p class="closing-text">If none of the above helps, no worries — we'll be in touch shortly. Your ticket number is <strong>[#TICKET-ID]</strong>.</p>
      <p class="closing-sig">— The SIL IT Help Desk team</p>
    </div>

  </div>

  <div class="footer">
    <p>This is an automated response. Please do not reply to this email — your ticket is already open and we'll contact you directly.</p>
  </div>

</div>

</body>
</html>
$autoresponse$
where desk_id = (select id from helpdesk.desks where slug = 'ghd');
