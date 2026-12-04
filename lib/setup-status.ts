/* What this deployment has switched on, read off its environment: which
   optional services are set up, what each one turns on, and which settings
   it still needs. Only whether a setting is there — never its value. */

export interface SetupItem {
  id: 'supabase' | 'service' | 'clock' | 'email' | 'push' | 'ai' | 'pco';
  label: string;
  on: boolean;
  /** What it turns on, in a line. */
  what: string;
  /** The settings still missing, by name. */
  needs: string[];
  /** Where the README explains it. */
  readme: string;
}

type Env = Record<string, string | undefined>;

const SERVICE = 'SUPABASE_SERVICE_ROLE_KEY';

export function setupStatus(env: Env): SetupItem[] {
  const missing = (...names: string[]) => names.filter((n) => !env[n]?.trim());
  const item = (id: SetupItem['id'], label: string, what: string, readme: string, names: string[]): SetupItem => {
    const needs = missing(...names);
    return { id, label, what, readme, needs, on: !needs.length };
  };
  return [
    item('supabase', 'Your own ministry, with sign-in', 'Real accounts and a ministry of your own, kept in your Supabase project. Without it this is the demo.', 'Running against Supabase', ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']),
    item('service', 'Server jobs', 'Lets the server act with nobody signed in — what the scheduled reports, pushes, prayer reminders and Planning Center need.', 'Report emails (optional)', [SERVICE]),
    item('clock', 'The schedule’s clock', 'Every 15 minutes (vercel.json does it on Vercel): scheduled reports and run sheets, queued pushes, the daily prayer reminder.', 'Report emails (optional)', ['CRON_SECRET', SERVICE]),
    item('email', 'Report emails', 'Scheduled reports and new access requests reach inboxes, not only the app.', 'Report emails (optional)', ['RESEND_API_KEY', 'EMAIL_FROM', SERVICE]),
    item('push', 'Push to phones', 'Notifications reach phones with the app closed.', 'Push notifications (optional)', ['NEXT_PUBLIC_VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', SERVICE]),
    item('ai', 'Drafts and ideas from Claude', 'Game rules, small-group guides and teaching-series ideas, drafted for a leader to check.', 'Ideas from Claude (optional)', ['ANTHROPIC_API_KEY']),
    item('pco', 'Planning Center', 'Import the roster from Planning Center and pull its check-ins.', 'Planning Center (optional)', ['PCO_CLIENT_ID', 'PCO_CLIENT_SECRET', SERVICE])
  ];
}
