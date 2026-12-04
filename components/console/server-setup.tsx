'use client';
/* Console › Setup: what this deployment has switched on. Each optional
   service, what it turns on, and — when it's off — the settings to add.
   Only whether a setting is there ever leaves the server. */
import { useEffect, useState } from 'react';
import { Section } from '@/components/console/kit';
import { Icon } from '@/components/ui';
import type { SetupItem } from '@/lib/setup-status';

export function ServerSetup() {
  const [res, setRes] = useState<{ demo: boolean; items: SetupItem[] } | { error: string } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch('/api/setup', { cache: 'no-store' });
        const j = await r.json();
        if (alive) setRes(r.ok ? j : { error: j.error ?? 'The server didn’t say.' });
      } catch {
        if (alive) setRes({ error: 'The server couldn’t be reached. Try again with a signal.' });
      }
    };
    void load();
    return () => {
      alive = false;
    };
  }, []);

  const items = res && 'items' in res ? res.items : [];
  const on = items.filter((i) => i.on).length;
  return (
    <Section
      title="What this server has switched on"
      sub={
        res && 'demo' in res && res.demo
          ? 'This is the demo, so none of it is needed here. On your own deployment, this is what each setting turns on — add them where you host the app, then redeploy.'
          : 'The optional services, and what each one turns on. Add a missing setting where you host the app, then redeploy. Only whether a setting is there is shown, never its value.'
      }
    >
      {!res ? <p className="text-[12.5px] text-neutral-500">Checking…</p> : null}
      {res && 'error' in res ? (
        <p role="alert" className="text-[12.5px] text-[#e0a3a3]">
          {res.error}
        </p>
      ) : null}
      {items.length ? <div className="text-[12px] text-neutral-400">{on + ' of ' + items.length + ' switched on'}</div> : null}
      <ul className="flex flex-col" aria-label="Services on this server">
        {items.map((i) => (
          <li key={i.id} className="flex items-start gap-3 border-t border-divider py-[10px] first:border-t-0">
            <Icon name={i.on ? 'ph-fill ph-check-circle' : 'ph ph-circle-dashed'} className={'mt-[2px] flex-none text-[16px] ' + (i.on ? 'text-accent-300' : 'text-neutral-500')} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-[13.5px] font-medium text-neutral-100">{i.label}</span>
                <span className={'text-[11px] font-semibold uppercase tracking-[.08em] ' + (i.on ? 'text-accent-300' : 'text-neutral-500')}>{i.on ? 'On' : 'Off'}</span>
              </div>
              <div className="mt-[2px] text-[12.5px] leading-[1.5] text-neutral-400 text-pretty">{i.what}</div>
              {!i.on ? (
                <div className="mt-1 text-[12px] leading-[1.5] text-neutral-500">
                  Add {i.needs.map((n, k) => (
                    <span key={n}>
                      {k ? (k === i.needs.length - 1 ? ' and ' : ', ') : ''}
                      <code className="rounded bg-neutral-900 px-1 py-[1px] text-[11.5px] text-neutral-300">{n}</code>
                    </span>
                  ))}{' '}
                  · README › {i.readme}
                </div>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
