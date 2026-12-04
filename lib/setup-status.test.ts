import { describe, expect, it } from 'vitest';
import { setupStatus } from '@/lib/setup-status';

const by = (env: Record<string, string>) => Object.fromEntries(setupStatus(env).map((i) => [i.id, i]));

describe('what this server has switched on', () => {
  it('with nothing set, it is the demo and every service names what it needs', () => {
    const s = by({});
    expect(Object.values(s).every((i) => !i.on)).toBe(true);
    expect(s.supabase.needs).toEqual(['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY']);
    expect(s.email.needs).toEqual(['RESEND_API_KEY', 'EMAIL_FROM', 'SUPABASE_SERVICE_ROLE_KEY']);
  });
  it('a service that runs with nobody signed in needs the service key too', () => {
    const s = by({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', PCO_CLIENT_ID: 'id', PCO_CLIENT_SECRET: 'sec', ANTHROPIC_API_KEY: 'k' });
    expect(s.push.on).toBe(false);
    expect(s.push.needs).toEqual(['SUPABASE_SERVICE_ROLE_KEY']);
    expect(s.pco.needs).toEqual(['SUPABASE_SERVICE_ROLE_KEY']);
    expect(s.ai.on).toBe(true);
    const all = by({ NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'pub', VAPID_PRIVATE_KEY: 'priv', SUPABASE_SERVICE_ROLE_KEY: 'svc', CRON_SECRET: ' ' });
    expect(all.push.on).toBe(true);
    expect(all.clock.needs).toEqual(['CRON_SECRET']);
  });
  it('says whether a setting is there, never what it is', () => {
    expect(JSON.stringify(setupStatus({ ANTHROPIC_API_KEY: 'sk-secret-value', SUPABASE_SERVICE_ROLE_KEY: 'svc-secret' }))).not.toMatch(/secret/);
  });
});
