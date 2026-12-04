/* Console › Setup › "What this server has switched on". Leaders only on a
   live ministry; the demo has nobody signed in and nothing to set up. It
   says whether each setting is there, never what it is. */
import { isSupabaseConfigured } from '@/lib/env';
import { getCurrentMembership } from '@/lib/get-membership';
import { canApprove } from '@/lib/permissions';
import { setupStatus } from '@/lib/setup-status';

export const dynamic = 'force-dynamic';

export async function GET() {
  const items = setupStatus(process.env);
  if (!isSupabaseConfigured()) return Response.json({ demo: true, items });
  const res = await getCurrentMembership();
  const m = res?.membership;
  if (!m || m.mode !== 'supabase') return Response.json({ error: 'Sign in to a ministry first.' }, { status: 401 });
  if (!canApprove(m.persona)) return Response.json({ error: 'Only a leader sees how the server is set up.' }, { status: 403 });
  return Response.json({ demo: false, items });
}
