/* The phone app, in demo mode: the screens a night runs on. */
import { expect, test } from '@playwright/test';
import { as, ready } from './helpers';

test('a coach’s points wait for approval; a scorekeeper’s post live', async ({ page, context, baseURL }) => {
  await as(context, 'coach', baseURL!);
  await page.goto('/dashboard/score');
  await ready(page);
  await expect(page.getByText('Posts go to the approval queue for a leader to review')).toBeVisible();
  await page.getByRole('button', { name: /^Yellow/ }).first().click();
  await page.getByRole('button', { name: /^General/ }).first().click();
  await page.getByRole('button', { name: /^\+\d/ }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /→ Yellow\. Sent for approval\./ })).toBeVisible();

  await as(context, 'scorekeeper', baseURL!);
  await page.goto('/dashboard/score');
  await ready(page);
  await expect(page.getByText(/Posts land on the board immediately/)).toBeVisible();
});

test('a leader opens live ministry time; a student sees nothing until it starts', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/live');
  await ready(page);
  await expect(page.getByRole('tab', { name: 'Run' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Open · / })).toBeVisible();

  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/live');
  await ready(page);
  await expect(page.getByText('Nothing live right now')).toBeVisible();
});

test('every role reaches its More menu without errors', async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  for (const role of ['leader', 'coach', 'captain', 'member', 'parent'] as const) {
    await as(context, role, baseURL!);
    await page.goto('/dashboard/more');
    await ready(page);
    await expect(page.getByRole('heading', { name: 'More' })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('More shows only rows whose screens the role can open', async ({ page, context, baseURL }) => {
  const more = async (role: 'member' | 'parent' | 'coach') => {
    await as(context, role, baseURL!);
    await page.goto('/dashboard/more');
    await ready(page);
    return page.locator('[data-screen-label="More menu"]');
  };
  let menu = await more('member');
  await expect(menu.getByRole('link', { name: /^Prayer Wall/ })).toBeVisible();
  await expect(menu.getByRole('link', { name: /^Submit Points/ })).toHaveCount(0);
  menu = await more('parent');
  await expect(menu.getByRole('link', { name: /^Bible & Memory/ })).toBeVisible();
  await expect(menu.getByRole('link', { name: /^Prayer/ })).toHaveCount(0);
  menu = await more('coach');
  await expect(menu.getByRole('link', { name: /^Prayer & Care/ })).toBeVisible();
  await menu.getByRole('link', { name: /^Submit Points/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/submit-points$/);
});

test('a family’s private link shows their student without signing in', async ({ page }) => {
  await page.goto('/f/demo-reid-family');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/Ellison/).first()).toBeVisible();
});

test('the public board shows standings by parent code', async ({ page }) => {
  await page.goto('/b/SR-9K42');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/Yellow/).first()).toBeVisible();
});

test('a leader reports another ministry’s library unit, and sees why theirs was reported', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/library');
  await ready(page);
  await page.getByRole('button', { name: /Invite Night/ }).click();
  await page.getByRole('button', { name: 'Report this unit' }).click();
  await page.getByRole('radio', { name: 'Not right for students' }).click();
  await page.getByRole('button', { name: 'Report it' }).click();
  await expect(page.getByText('Reported. It’s out of your library.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Invite Night/ })).toHaveCount(0);

  await page.getByRole('button', { name: /Who do you text at 2am/ }).click();
  await expect(page.getByText(/one more report hides it/)).toBeVisible();
  await expect(page.getByText(/not for our sixth graders/)).toBeVisible();
});

test('Back walks the real way back, and More remembers recent screens', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  /* Loaded cold, a screen's Back goes to its parent. */
  await page.goto('/dashboard/library');
  await ready(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/dashboard\/more$/);
  /* Opened from inside the app, Back returns to whatever opened it. */
  await page.getByRole('link', { name: /^Calendar/ }).first().click();
  await expect(page).toHaveURL(/\/dashboard\/calendar$/);
  await page.locator('a[href^="/dashboard/events/"]').first().click();
  await expect(page).toHaveURL(/\/dashboard\/events\//);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/calendar$/);
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/more$/);
  /* Two deep screens visited: Recent shows them, survives a reload, and
     steps aside while searching. */
  const recent = page.getByText('Recent', { exact: true });
  await expect(recent).toBeVisible();
  await expect(page.getByRole('link', { name: 'Library' }).first()).toBeVisible();
  await page.reload();
  await ready(page);
  await expect(recent).toBeVisible();
  await page.getByLabel('Search everything').fill('prayer');
  await expect(recent).toHaveCount(0);
});

test('a leader tours the app, previews a brand-new season, and resets the demo', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/more');
  await ready(page);
  await page.getByRole('button', { name: /^Leader tour/ }).click();
  const tour = page.getByRole('dialog', { name: 'Walkthrough' });
  await expect(tour).toContainText(/1 of \d+/);
  await tour.getByRole('button', { name: 'End the walkthrough' }).click();
  await expect(tour).toHaveCount(0);

  /* The blank ministry: no squads on the board, and More offers the way back. */
  await page.goto('/dashboard/more');
  await ready(page);
  await page.getByRole('button', { name: /^Preview a brand-new season/ }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await ready(page);
  await page.goto('/dashboard/score');
  await ready(page);
  await expect(page.getByRole('button', { name: /^Yellow/ })).toHaveCount(0);
  await page.goto('/dashboard/more');
  await ready(page);
  await expect(page.getByRole('button', { name: /^Preview a brand-new season/ })).toHaveCount(0);
  await page.getByRole('button', { name: /^Reset the demo/ }).click();
  await ready(page);
  await expect(page.getByRole('button', { name: /^Preview a brand-new season/ })).toBeVisible();
});

test('a small group screen starts from an idea, and its picture plays behind the words', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/season-plan?tab=groups');
  await ready(page);
  await page.getByRole('button', { name: 'New small group' }).click();
  const editor = page.getByRole('dialog', { name: 'Small group editor' });
  await editor.getByLabel('Title').fill('Week 9 · Courage');
  await editor.getByRole('group', { name: 'Add a screen' }).getByRole('button', { name: /Scripture/ }).click();
  await editor.getByRole('region', { name: 'Scripture ideas' }).getByRole('button', { name: /^Do not fear/ }).click();
  await expect(editor.getByLabel('Headline')).toHaveValue('Do not fear');
  await expect(editor.getByLabel('Reference')).toHaveValue('Joshua 1:9');
  await editor.getByRole('button', { name: 'Add a picture' }).click();
  await editor.getByLabel('Search pictures').fill('camp');
  await editor.getByRole('button', { name: 'Campfire circle' }).click();
  await editor.getByRole('group', { name: 'Where the picture goes' }).getByRole('button', { name: 'Behind' }).click();
  await expect(editor.getByText('Fade, so the words stay readable')).toBeVisible();
  await editor.getByRole('group', { name: 'Add a screen' }).getByRole('button', { name: /Prayer requests/ }).click();
  await editor.getByRole('button', { name: 'Start blank' }).click();
  await expect(editor.getByLabel('Headline')).toHaveCount(2);
  await editor.getByRole('button', { name: 'Save guide' }).click();
  await page.getByRole('button', { name: /^Play · 2/ }).last().click();
  const player = page.getByRole('dialog', { name: 'Week 9 · Courage' });
  await expect(player.getByText('Joshua 1:9')).toBeVisible();
  await expect(player.getByRole('img', { name: 'Campfire circle' })).toBeVisible();
});

test('a chat thread can be muted, left unread, or flagged for a leader who reads it', async ({ page, context, baseURL }) => {
  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/chat?t=team-yellow');
  await ready(page);
  await page.getByRole('button', { name: 'Thread options' }).click();
  await page.getByRole('menuitem', { name: 'Mute this thread' }).click();
  await expect(page.getByText(/· muted$/)).toBeVisible();
  await page.getByRole('button', { name: 'Thread options' }).click();
  await page.getByRole('menuitem', { name: 'Mark unread' }).click();
  await expect(page).toHaveURL(/\/dashboard\/chat$/);
  /* Muted: it lists, but its unread never counts. */
  const row = page.getByRole('button', { name: /^Yellow Squad\s*,\s*muted/ });
  await expect(row).toBeVisible();
  await expect(row.getByText('1', { exact: true })).toHaveCount(0);

  await row.click();
  await page.getByRole('button', { name: 'Thread options' }).click();
  await page.getByRole('menuitem', { name: 'Flag for a leader' }).click();
  await expect(page.getByText('You flagged this for a leader.', { exact: false })).toBeVisible();

  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/notifications');
  await ready(page);
  await page.getByRole('link', { name: /flagged the Yellow Squad thread/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/chat\?t=team-yellow/);
  const banner = page.getByRole('status').filter({ hasText: 'Flagged for a leader by' });
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'Mark read' }).click();
  await expect(banner).toHaveCount(0);
});

test('a trip waits on signed forms and tracks money until the office counts it', async ({ page, context, baseURL }) => {
  /* A student whose medical form isn't signed can't say they're going. */
  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/events/e5');
  await ready(page);
  await expect(page.getByRole('status').filter({ hasText: /Not signed yet: .*Medical & allergies/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Going/ })).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('button', { name: /Maybe/ }).click();
  await expect(page.getByRole('button', { name: /Maybe/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Pay online — not open' })).toBeDisabled();

  /* A leader sees who can't go yet, marks a payment, and counts it. */
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/events/e5');
  await ready(page);
  await expect(page.getByRole('region', { name: 'Forms for this trip' })).toContainText('Ellison Reid');
  const cash = page.getByRole('region', { name: 'Trip money' });
  await expect(cash).toContainText('$125 counted · $85 waiting to be counted');
  await cash.getByLabel('Who paid').selectOption('Ellison Reid');
  await cash.getByRole('button', { name: 'Mark paid' }).click();
  await expect(cash).toContainText('$125 counted · $170 waiting to be counted');
  await cash.getByRole('button', { name: 'Count $85 from Hannah Duff' }).click();
  await expect(cash).toContainText('$210 counted · $85 waiting to be counted');
});

test('closing the night sends the reports set to go when it closes, and everyone the final standings', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/huddle');
  await ready(page);
  const end = page.getByRole('button', { name: 'End the night' });
  for (let i = 0; i < 20 && !(await end.isVisible()); i++) await page.getByRole('button', { name: /^Next · / }).click();
  await end.click();
  await expect(page.getByText('Night closed. 1 report is on the way to leaders now', { exact: false })).toBeVisible();
  await expect(page.getByText(/Everyone gets tonight’s final standings\.$/)).toBeVisible();
  /* The demo's one phone shows the push everyone else gets. */
  const push = page.getByRole('button', { name: 'Open notification' });
  await expect(push).toContainText('Week 9 is in the books');
  await expect(push).toContainText(/^.*Week 9 is in the books.*\d[\d,]* · .* — (\w+ leads|level at the top)\./);
  await page.goto('/console?tab=reports');
  await ready(page);
  await expect(page.getByText('Went out when tonight closed')).toBeVisible();
});

test('texting a volunteer opens the phone’s own messages, with the text written', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/huddle');
  await ready(page);
  const card = page.locator('.sr-card').filter({ has: page.getByRole('button', { name: /( is here| — mark here)$/ }) }).first();
  await card.locator('button[aria-expanded]').click();
  const text = page.getByRole('link', { name: /^Text .+ from your phone$/ });
  await expect(text).toHaveAttribute('href', /^sms:\?&body=Hi%20/);
});

test('a captain’s nudge reaches the student, and a text home goes through a leader', async ({ page, context, baseURL }) => {
  await as(context, 'captain', baseURL!);
  await page.goto('/dashboard/captain-view');
  await ready(page);
  const rows = page.locator('div.flex.min-h-11').filter({ has: page.getByRole('button', { name: /^(Nudge|Close)$/ }) });

  const me = rows.filter({ hasText: 'Ellison Reid' });
  await me.getByRole('button', { name: 'Nudge' }).click();
  await page.getByRole('button', { name: /^Push to their phone/ }).click();
  await expect(page.getByText('Nudged. Ellison sees it in SquadRise, and as a push if it’s on for their phone.')).toBeVisible();
  await expect(me).toContainText('nudged');
  await me.getByRole('button', { name: 'Nudge' }).click();
  await page.getByRole('button', { name: /^Push to their phone/ }).click();
  await expect(page.getByText('Already nudged tonight — one is enough. Go find them?')).toBeVisible();

  const other = rows.filter({ hasNotText: 'Ellison Reid' }).first();
  const name = (await other.locator('.truncate').first().innerText()).trim();
  await other.getByRole('button', { name: 'Nudge' }).click();
  await page.getByRole('button', { name: /^Get a leader to text home/ }).click();
  await expect(page.getByText('Asked. A leader texts ' + name.split(' ')[0] + '’s household — they have the number.')).toBeVisible();

  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/notifications');
  await ready(page);
  await expect(page.getByRole('link', { name: /Your squad is looking for you/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /household\?/ })).toHaveCount(0);

  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/notifications');
  await ready(page);
  await page.getByRole('link', { name: new RegExp('Text ' + name + '’s household\\?') }).click();
  await expect(page).toHaveURL(/\/dashboard\/parents\?family=/);
  const card = page.getByRole('dialog', { name: 'Family' });
  await expect(card).toContainText('Ellison Reid asked for a text home at');
  await expect(card.getByRole('link', { name: /^Text / })).toHaveAttribute('href', /^sms:\+?\d+\?&body=Hi%20.+coming%20tonight%3F$/);
  await expect(card.getByRole('link', { name: /^Call / })).toHaveAttribute('href', /^tel:/);
});

test('notifications say what push does on this phone', async ({ page, context, baseURL }) => {
  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/notifications');
  await ready(page);
  await expect(page.getByRole('group', { name: 'Push on this phone' })).toContainText('In the demo this phone stands in for everyone');
  await page.getByRole('button', { name: 'Notification settings' }).click();
  await expect(page.getByRole('button', { name: /Nudges from your squad/ })).toHaveAttribute('aria-pressed', 'true');
});

test('nudging an event’s no-replies is once a day, and their families get a copy', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/events/e4');
  await ready(page);
  await page.getByRole('button', { name: /^Nudge the \d+ who haven’t answered/ }).click();
  await expect(page.getByText(/^Nudged — pushed to whoever hasn’t answered, in the announcement thread, and on \d+ families’ links\.$/)).toBeVisible();
  await expect(page.getByRole('button', { name: /^Already nudged today/ })).toBeVisible();
  await page.getByRole('button', { name: /^Already nudged today/ }).click();
  await expect(page.getByText('Already nudged today.')).toBeVisible();

  await page.goto('/dashboard/parents');
  await ready(page);
  await expect(page.getByText(/Haven’t answered · Season finale \+ trophy night/).first()).toBeVisible();
});

test('a guide saved on this phone plays from the offline page, with no app at all', async ({ page, context, baseURL }) => {
  await as(context, 'coach', baseURL!);
  await page.goto('/dashboard/season-plan?tab=groups');
  await ready(page);
  const save = page.getByRole('button', { name: 'Save offline: Week 9 · Identity in Christ' });
  await save.click();
  await expect(page.getByText('Saved on this phone — it opens with no signal.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saved offline: Week 9 · Identity in Christ' })).toHaveAttribute('aria-pressed', 'true');

  /* What the service worker shows when SquadRise can't load. */
  await page.goto('/offline.html');
  const saved = page.getByRole('region', { name: 'Small groups saved on this phone' });
  await expect(saved).toContainText('Week 9 · Identity in Christ');
  await expect(saved).toContainText('Grace Community Students · Week 9 · 6 screens');
  await saved.getByRole('button', { name: 'Play Week 9 · Identity in Christ' }).click();
  const player = page.getByRole('dialog', { name: 'Week 9 · Identity in Christ' });
  await expect(player.getByText('Warm-up thought')).toBeVisible();
  await expect(player.getByText('1 / 6')).toBeVisible();
  await player.getByRole('button', { name: 'Next' }).click();
  await expect(player.getByText('Ephesians 2:10')).toBeVisible();
  for (let i = 0; i < 3; i++) await player.getByRole('button', { name: 'Next' }).click();
  await player.getByRole('button', { name: 'Helped a teammate' }).click();
  await player.getByRole('button', { name: 'Reveal results' }).click();
  await expect(player.getByText('1 vote from your circle')).toBeVisible();
  await player.getByRole('button', { name: 'Next' }).click();
  await player.getByRole('button', { name: /Everyone shares one prayer request/ }).click();
  await expect(player.getByText('1 of 3 done')).toBeVisible();
  await player.getByRole('button', { name: 'Finish' }).click();
  await expect(player).toBeHidden();

  /* Taken off the phone, it's gone from the offline page too. */
  await page.goto('/dashboard/season-plan?tab=groups');
  await ready(page);
  await page.getByRole('button', { name: 'Saved offline: Week 9 · Identity in Christ' }).click();
  await expect(page.getByText('Taken off this phone. It still opens with signal.')).toBeVisible();
  await page.goto('/offline.html');
  await expect(page.getByRole('region', { name: 'Small groups saved on this phone' })).toBeHidden();
});

test('pulling Home down from the top reads the ministry again', async ({ page }) => {
  await page.goto('/dashboard');
  await ready(page);
  /* Someone else's change, as the demo keeps it. */
  await page.evaluate(() => {
    const raw = localStorage.getItem('squadrise_demo_v1');
    const d = raw ? JSON.parse(raw) : null;
    if (!d) throw new Error('no demo snapshot yet');
    d.config.ministryName = 'Grace Students Live';
    localStorage.setItem('squadrise_demo_v1', JSON.stringify(d));
  });
  const x = (page.viewportSize()?.width ?? 400) / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', 200);
  for (let y = 210; y <= 400; y += 20) await touch('touchMove', y);
  await expect(page.getByText('Let go to refresh')).toBeVisible();
  await touch('touchEnd', 400);
  await expect(page.getByText('Home refreshed.')).toBeVisible();
  await expect(page.getByText('Grace Students Live').first()).toBeVisible();
});

test('the recap card posts into the week’s album, and a second post replaces it', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('/dashboard/recap');
  await ready(page);
  const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save PNG' }).click()]);
  expect(png.suggestedFilename()).toMatch(/^squadrise-week\d+-recap\.png$/);
  await page.getByRole('button', { name: /^Post to the Week \d+ album$/ }).click();
  await expect(page.getByText(/^Posted to the Week \d+ album — everyone sees it under Media\.$/)).toBeVisible();
  await page.getByRole('button', { name: /^Replace the card in the Week \d+ album$/ }).click();
  await expect(page.getByText(/^Replaced in the Week \d+ album/)).toBeVisible();
  const cards = await page.evaluate(() => (JSON.parse(localStorage.getItem('squadrise_demo_v1') ?? '{}').media ?? []).filter((m: { label: string }) => / recap card$/.test(m.label)).length);
  expect(cards).toBeLessThanOrEqual(1);
});

test('a prayer request is read only by the leader who has it', async ({ page, context, baseURL }) => {
  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  const card = (who: string) => page.locator('.sr-card').filter({ has: page.getByText(who, { exact: true }) }).first();
  /* Pastor Mike has Isaac's; nobody has the anonymous one yet. */
  await expect(card('Isaac Smith')).toContainText('Yours');
  await expect(card('Isaac Smith')).toContainText('My grandma has surgery Thursday morning');
  await expect(card('Anonymous')).toContainText('Nobody has it yet');
  await expect(card('Anonymous')).not.toContainText('Things at home got loud');
  await card('Anonymous').getByRole('button', { name: 'Take it to read' }).click();
  await expect(page.getByText('It’s yours. Only you read it until it’s on the wall.')).toBeVisible();
  await expect(card('Anonymous')).toContainText('Things at home got loud');

  /* Handed on, it's sealed to him. */
  await card('Isaac Smith').getByRole('button', { name: 'Hand it to another leader' }).click();
  await page.getByRole('group', { name: /Hand Isaac Smith’s request to/ }).getByRole('button', { name: 'Renee Boyd' }).click();
  await expect(page.getByText('Handed to Renee Boyd. Only they read it now.')).toBeVisible();
  await expect(card('Isaac Smith')).toContainText('Only Renee Boyd reads this one.');
  await expect(card('Isaac Smith')).not.toContainText('My grandma');
  await expect(card('Isaac Smith').getByRole('button', { name: /Take it/ })).toHaveCount(0);

  /* The owner, who now has it, reads it. */
  await as(context, 'owner', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  await expect(card('Isaac Smith')).toContainText('My grandma has surgery Thursday morning');
  await expect(card('Anonymous')).toContainText('Only Pastor Mike reads this one.');
  await expect(card('Anonymous').getByRole('button', { name: 'Take it over from Pastor Mike' })).toBeVisible();
});

test('an owner sends new prayer requests straight to a prayer lead, and one left waiting says how long', async ({ page, context, baseURL }) => {
  const card = (who: string) => page.locator('.sr-card').filter({ has: page.getByText(who, { exact: true }) }).first();
  /* The anonymous request came in two days ago, and nobody has taken it. */
  await context.addInitScript(() => {
    try {
      const raw = localStorage.getItem('squadrise_demo_v1');
      if (!raw) return;
      const d = JSON.parse(raw);
      for (const q of d.prayerQueue ?? []) if (q.who === 'Anonymous') q.at = Date.now() - 50 * 3_600_000;
      localStorage.setItem('squadrise_demo_v1', JSON.stringify(d));
    } catch {
      /* first load: nothing stored yet */
    }
  });
  await as(context, 'owner', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  await page.reload();
  await ready(page);
  await expect(card('Anonymous')).toContainText('Nobody has it yet · waiting 2 days');
  await expect(page.getByText(/^New requests wait for a leader to take one\. One nobody has taken is sent to the leaders again each day it waits\./)).toBeVisible();
  await page.getByLabel('New prayer requests go to').selectOption({ label: 'Pastor Mike' });
  await expect(page.getByText('New requests go straight to Pastor Mike. Only they read them.')).toBeVisible();

  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  await page.getByLabel('Prayer request').fill('Please pray for my sister, her surgery is Friday.');
  await page.getByRole('button', { name: 'Send to my leaders' }).click();
  await expect(page.getByText('Sent. A leader prays over it before anything is posted.')).toBeVisible();

  await as(context, 'leader', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  await expect(card('Ellison Reid')).toContainText('Yours');
  await expect(card('Ellison Reid')).toContainText('Please pray for my sister');
  await expect(page.getByText(/^New requests go straight to you — /)).toBeVisible();
  await expect(page.getByLabel('New prayer requests go to')).toHaveCount(0);

  await as(context, 'owner', baseURL!);
  await page.goto('/dashboard/follow-ups');
  await ready(page);
  await expect(card('Ellison Reid')).toContainText('With Pastor Mike');
  await expect(card('Ellison Reid')).not.toContainText('Please pray for my sister');
});
