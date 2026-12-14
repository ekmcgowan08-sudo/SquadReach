/* The desk: the planner and the console, in demo mode. */
import { expect, test } from '@playwright/test';
import { as, demoDate, demoNight, longDay, ready, shortDay } from './helpers';

test.beforeEach(async ({ context, baseURL }) => {
  await as(context, 'leader', baseURL!);
});

test('moving a roadmap item is one undo step', async ({ page }) => {
  await page.goto('/planner/roadmap');
  await ready(page);
  const chip = page.getByRole('button', { name: /Gospel of Mark/ }).first();
  const x0 = (await chip.boundingBox())!.x;
  await chip.focus();
  await page.keyboard.press('Alt+ArrowRight');
  await expect.poll(async () => (await page.getByRole('button', { name: /Gospel of Mark/ }).first().boundingBox())!.x).toBeGreaterThan(x0);
  await expect(page.getByText(/^Saved on this device \d/)).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await page.getByRole('button', { name: /Gospel of Mark/ }).first().boundingBox())!.x).toBe(x0);
});

test('publishing shows exactly what changes, then nothing is left to publish', async ({ page }) => {
  await page.goto('/planner/roadmap?publish=1');
  await ready(page);
  const dialog = page.getByRole('dialog', { name: 'Publish the plan' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeVisible();
});

test('the plan setup walks through to a saved plan', async ({ page }) => {
  await page.goto('/planner/setup');
  await ready(page);
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: /Save the plan|Create the plan/ }).click();
  await expect(page.getByText('Setup complete')).toBeVisible();
});

test('live ministry time: open, answer, reveal — and the room screen follows', async ({ page, context }) => {
  await page.goto('/planner/live?tab=run');
  await ready(page);
  const [room] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Open the room screen' }).click()]);
  await room.waitForLoadState('networkidle');
  expect(new URL(room.url()).pathname).toBe('/live/room');
  /* The demo's room lives on this device, so there is no cast link to make. */
  await expect(page.getByRole('button', { name: 'Cast to a TV' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Open · / }).click();
  await page.getByRole('button', { name: /Paul/ }).last().click();
  await expect(page.getByText('Your answer')).toBeVisible();
  await expect(room.getByText('Who wrote the letter to the Ephesians?')).toBeVisible();
  await page.getByRole('button', { name: 'Reveal' }).click();
  await expect(page.getByText('Correct')).toBeVisible();
});

test('a phone sends a verse fill-in and a word by tapping Send', async ({ page }) => {
  await page.goto('/planner/live?tab=run');
  await ready(page);
  await page.getByRole('button', { name: '4. Verse fill-in' }).click();
  await page.getByRole('button', { name: /^Open · / }).click();
  await page.getByLabel('Blank 1').fill('grace');
  await page.getByLabel('Blank 2').fill('faith');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('Sent. You can change it until time’s up.')).toBeVisible();

  await page.getByRole('button', { name: '3. Word cloud' }).click();
  await page.getByRole('button', { name: /^Open · / }).click();
  await page.getByLabel('Your word').fill('hope');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('You sent “hope”', { exact: false })).toBeVisible();
});

test('a visitor without the app plays along with the night’s code, and a leader can take them off', async ({ page, context }) => {
  page.on('dialog', (dl) => void dl.accept());
  await page.goto('/planner/live?tab=run');
  await ready(page);
  const visitors = page.getByRole('group', { name: 'Visitors without the app' });
  await visitors.getByRole('button', { name: 'Give visitors a code' }).click();
  const shown = visitors.getByText(/^GRACE \d{4}$/);
  await expect(shown).toBeVisible();
  const code = (await shown.textContent())!;

  /* The room screen says where to type it. */
  const [room] = await Promise.all([context.waitForEvent('page'), page.getByRole('button', { name: 'Open the room screen' }).click()]);
  await expect(room.getByText('No app? Go to', { exact: false })).toContainText(code);

  /* A visitor's phone: no account, the code typed with a space or without. */
  const guest = await context.newPage();
  await guest.goto('/v');
  await guest.getByLabel('The code on the screen').fill('grace' + code.slice(-4));
  await guest.getByRole('button', { name: 'Join' }).click();
  await guest.getByLabel('Your first name').fill('Wren 2 <3');
  await guest.getByRole('button', { name: 'I’m in' }).click();
  await expect(guest.getByText('You’re in, Wren.')).toBeVisible();

  await page.getByRole('button', { name: /^Open · / }).click();
  await expect(guest.getByText('Who wrote the letter to the Ephesians?')).toBeVisible();
  await guest.getByRole('button', { name: /Paul/ }).click();
  await expect(guest.getByText('Your answer')).toBeVisible();
  await expect(visitors.getByRole('listitem').filter({ hasText: 'Wren' })).toContainText('1 answer');

  await visitors.getByRole('button', { name: 'Take Wren off' }).click();
  await expect(visitors.getByText('No visitors have answered yet.')).toBeVisible();
  await visitors.getByRole('button', { name: 'Stop letting visitors in' }).click();
  await expect(visitors.getByRole('button', { name: 'Give visitors a code' })).toBeVisible();
});

test('a cast link in the demo says where the room screen is instead', async ({ page }) => {
  await page.goto('/c/' + 'a'.repeat(64));
  await expect(page.getByText('Casting needs the live app')).toBeVisible();
});

test('coverage explains a cell, and a check can be set aside with a reason', async ({ page }) => {
  await page.goto('/planner/coverage');
  await ready(page);
  await page.getByRole('button', { name: /The Holy Spirit, class of 2031/ }).click();
  await expect(page.getByText(/doesn’t come up in any of their/)).toBeVisible();
  await page.goto('/planner/roadmap?view=checks');
  await ready(page);
  await page.getByRole('button', { name: 'Set aside…' }).first().click();
  await page.getByLabel('Reason').fill('Covered at the fall retreat');
  await page.getByRole('button', { name: 'Set aside', exact: true }).click();
  await expect(page.getByText(/Covered at the fall retreat/)).toBeVisible();
});

test('the console shows the delivery schedule and who can do what', async ({ page }) => {
  await page.goto('/console?tab=reports');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Delivery schedule' })).toBeVisible();
  await page.goto('/console?tab=people');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Who can do what' })).toBeVisible();
});

test('the one-pager renders for both audiences', async ({ page }) => {
  await page.goto('/planner/one-pager');
  await ready(page);
  await expect(page.getByText('Seven-year plan · for parents & students')).toBeVisible();
  await page.getByRole('button', { name: 'Elders & staff' }).click();
  await expect(page.getByText('Seven-year plan · for elders & staff')).toBeVisible();
});

test('pricing never reaches a ministry, not even its owner', async ({ page, context, baseURL }) => {
  await as(context, 'owner', baseURL!);
  const res = await page.goto('/vendor');
  expect(res?.status()).toBe(404);
  await page.goto('/console');
  await ready(page);
  await expect(page.getByText(/Plans & Billing|per student per year/)).toHaveCount(0);
});

test('on a touch screen, a roadmap chip is held, slid and lifted to move it', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 900 } });
  await as(context, 'leader', baseURL!);
  const page = await context.newPage();
  await page.goto('/planner/roadmap');
  await ready(page);
  const chip = () => page.getByRole('button', { name: /Gospel of Mark/ }).first();
  const from = (await chip().boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const x0 = from.x + from.width / 2;
  const y0 = from.y + from.height / 2;
  await finger('touchStart', x0, y0);
  await page.waitForTimeout(550);
  for (let i = 1; i <= 8; i++) await finger('touchMove', x0 + (from.width + 30) * (i / 8), y0);
  await finger('touchEnd');
  await expect.poll(async () => (await chip().boundingBox())!.x).toBeGreaterThan(from.x + 40);
  /* Lifting the finger drops; it doesn't also open the item. */
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await chip().boundingBox())!.x).toBe(from.x);
  /* A tap a moment later still opens it (the lift's own click is the
     only one swallowed). */
  await page.waitForTimeout(400);
  await page.touchscreen.tap(x0, y0);
  await expect(page.getByRole('dialog', { name: /Gospel of Mark/ })).toBeVisible();
  await context.close();
});

test('on a touch screen, a ministry-year bar is held and slid to another month', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 900 } });
  await as(context, 'leader', baseURL!);
  const page = await context.newPage();
  await page.goto('/planner/year');
  await ready(page);
  const bar = () => page.getByRole('button', { name: /^Fall kickoff/ }).first();
  const from = (await bar().boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const finger = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const x0 = from.x + from.width / 2;
  const y0 = from.y + from.height / 2;
  await finger('touchStart', x0, y0);
  await page.waitForTimeout(550);
  for (let i = 1; i <= 8; i++) await finger('touchMove', x0 + (from.width + 6) * 2 * (i / 8), y0);
  await finger('touchEnd');
  await expect.poll(async () => (await bar().boundingBox())!.x).toBeGreaterThan(from.x + from.width);
  await context.close();
});

test('who-can-do-what prints on its own, chat scoping included', async ({ page }) => {
  await page.goto('/console?tab=people');
  await ready(page);
  await expect(page.getByRole('button', { name: 'Print' })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('.sr-print-root');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Chat is scoped by tier, not by role')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Who can do what' })).toBeHidden();
});

test('People explains Planning Center in the demo, and the connect route says it isn’t set up', async ({ page }) => {
  await page.goto('/console?tab=people');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Planning Center' })).toBeVisible();
  await expect(page.getByText(/On the live app a leader connects the church’s Planning Center once/)).toBeVisible();
  await page.goto('/api/pco/connect');
  await expect(page).toHaveURL(/\/console\?tab=people&pco=unavailable$/);
});

test('Prep & recap turns to the recap once the night wraps, and the title turns it back', async ({ page }) => {
  await page.goto('/planner/prep');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Reminders' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prep week' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('group', { name: 'Preview as of' }).getByRole('button', { name: 'Next day', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Follow-ups' })).toBeVisible();
  await expect(page.getByText('In the room', { exact: true })).toBeVisible();
  await expect(page.getByText(/^\d+ \/ \d+$/)).toBeVisible();
  await page.getByRole('button', { name: 'Prep week' }).click();
  await expect(page).toHaveURL(/view=prep/);
  await expect(page.getByRole('heading', { name: 'Reminders' })).toBeVisible();
});

test('People: approve a proposed swap, then take a paper slip on the Parents side', async ({ page }) => {
  await page.goto('/planner/people');
  await ready(page);
  const nextWeek = 'Game lead on ' + shortDay(demoDate('2026-11-04'));
  await expect(page.getByRole('combobox', { name: nextWeek, exact: true })).toHaveValue('Marcus Hall');
  await page.getByRole('button', { name: 'Approve · Jordan P. takes it' }).click();
  await expect(page.getByText('Marcus H. can’t do game lead')).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: nextWeek, exact: true })).toHaveValue('Jordan Pike');

  await page.getByRole('button', { name: 'Parents', exact: true }).click();
  await expect(page).toHaveURL(/tab=parents/);
  await expect(page.getByText('2 of 6 signed')).toBeVisible();
  await page.getByRole('button', { name: 'Mark a paper slip for Isaac Smith' }).first().click();
  await expect(page.getByText('3 of 6 signed')).toBeVisible();
});

test('Season & night opens on the season, and a month card opens its night', async ({ page }) => {
  await page.goto('/planner/season');
  await ready(page);
  await expect(page.getByText('Teaching arc')).toBeVisible();
  await expect(page.getByText('Gatherings', { exact: true })).toBeVisible();
  await page.getByRole('group', { name: 'View' }).getByRole('button', { name: 'Month' }).click();
  await expect(page.getByText(/^\d+ of \d+ Wednesdays in play/)).toBeVisible();
  /* Last week's night — a month back, when the month just turned. */
  const lastWeek = demoDate('2026-10-21');
  /* \b: December 2 isn't December 23. */
  const card = page.getByRole('button', { name: new RegExp('^' + longDay(lastWeek) + '\\b') });
  if (!(await card.isVisible())) await page.getByRole('button', { name: 'Previous month' }).click();
  await card.click();
  await expect(page).toHaveURL(new RegExp('night=' + lastWeek));
  await expect(page.getByText('Service order')).toBeVisible();
});

test('Roadmap follows one class down the plan, a repeated grade taking two years', async ({ page }) => {
  await page.goto('/planner/roadmap?view=journey');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'The class of 2033' })).toBeVisible();
  await expect(page.getByText('7 years inside the plan · 6th through 12th')).toBeVisible();
  await page.getByText('Repeats a grade').locator('..').getByRole('button', { name: '8th' }).click();
  await expect(page.getByText('repeating 8th')).toBeVisible();
  await expect(page.getByText('7 years inside the plan · 6th through 11th')).toBeVisible();
  await page.getByRole('button', { name: 'Board', exact: true }).click();
  await expect(page.getByTitle('The class of 2033 is in 9th grade')).toBeVisible();
});

test('Ministry time: duplicate an activity, then turn the copy into a this-or-that', async ({ page }) => {
  await page.goto('/planner/live');
  await ready(page);
  await expect(page.getByText('Activities').locator('..').getByText('5', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Duplicate' }).click();
  await expect(page.getByText('Activities').locator('..').getByText('6', { exact: true })).toBeVisible();
  await page.getByRole('group', { name: 'Activity' }).getByRole('button', { name: 'This or that' }).click();
  await expect(page.getByText('2. This or that')).toBeVisible();
  await expect(page.getByRole('textbox').first()).toHaveValue('Who wrote the letter to the Ephesians?');
});

test('the leader tour follows a new leader across the desk screens', async ({ page }) => {
  await page.goto('/planner/coverage');
  await ready(page);
  await page.getByRole('button', { name: 'Leader tour' }).click();
  await expect(page).toHaveURL(/\/planner$/);
  const tour = page.getByRole('dialog', { name: 'Leader tour' });
  await expect(tour).toContainText('1 of 13');
  await tour.getByRole('button', { name: /^Next: Fill roles/ }).click();
  await tour.getByRole('button', { name: 'Next: Prep week' }).click();
  await expect(page).toHaveURL(/\/planner\/prep\?view=prep$/);
  await expect(tour).toContainText('3 of 13');
  await page.reload();
  await ready(page);
  await expect(tour).toContainText('Prep week');
  await tour.getByRole('button', { name: 'End the tour' }).click();
  await expect(tour).toHaveCount(0);
});

test('⌘K’s debrief action opens tonight’s night, not the season', async ({ page }) => {
  await page.goto('/planner/season?debrief=1');
  await ready(page);
  await expect(page.getByText('Service order')).toBeVisible();
});

test('a challenge set up in the console runs on the phone only in its weeks', async ({ page }) => {
  await page.goto('/console?tab=challenges');
  await ready(page);
  await page.getByRole('button', { name: 'Add challenge' }).click();
  const card = page.getByRole('region', { name: 'Challenge: New challenge' });
  await card.getByLabel('Title').fill('Bring a parent night');
  await card.getByLabel('Title').press('Enter');
  const mine = page.getByRole('region', { name: 'Challenge: Bring a parent night' });
  await mine.getByRole('button', { name: 'None' }).click();
  await expect(mine.getByText('Runs: Paused')).toBeVisible();
  await page.goto('/dashboard/races');
  await ready(page);
  await expect(page.getByText('Bring a parent night')).toHaveCount(0);
  await page.goto('/console?tab=challenges');
  await ready(page);
  await page.getByRole('region', { name: 'Challenge: Bring a parent night' }).getByRole('button', { name: 'All' }).click();
  await page.goto('/dashboard/races');
  await ready(page);
  await expect(page.getByText('Bring a parent night')).toBeVisible();
});

test('a drill switched off in the console leaves the phone’s Bible screen', async ({ page }) => {
  await page.goto('/dashboard/bible');
  await ready(page);
  await expect(page.getByRole('button', { name: 'Scramble', exact: true })).toBeVisible();
  await page.goto('/console?tab=bible');
  await ready(page);
  await page.getByRole('checkbox', { name: 'Scramble' }).uncheck();
  await expect(page.getByText('5 of 6 run this week.', { exact: false })).toBeVisible();
  await page.goto('/dashboard/bible');
  await ready(page);
  await expect(page.getByRole('button', { name: 'Flashcards', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scramble', exact: true })).toHaveCount(0);
});

test('draft day puts one squad on the clock at a time, and a trade is kept in the history', async ({ page }) => {
  await page.goto('/console?tab=draft');
  await ready(page);
  await page.getByRole('button', { name: 'Start the draft' }).click();
  await expect(page.getByText('On the clock: Yellow')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Draft Marcus Webb on Red' })).toBeDisabled();
  await page.getByRole('button', { name: 'Draft Marcus Webb on Yellow' }).click();
  await expect(page.getByText('On the clock: Red')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Place Marcus Webb' })).toHaveCount(0);
  await page.getByRole('button', { name: 'End the draft' }).click();
  await expect(page.getByRole('button', { name: 'Start the draft' })).toBeVisible();

  await page.getByLabel('Student to trade').selectOption({ label: 'Marcus Webb' });
  await page.getByRole('button', { name: 'Confirm trade' }).click();
  await expect(page.getByText('Marcus Webb to Red')).toBeVisible();
});

test('after the student rounds the squads draft coaches, and the recap shows who went where', async ({ page }) => {
  await page.goto('/console?tab=draft');
  await ready(page);
  await expect(page.getByRole('group', { name: 'Place coach Aliyah Grant' })).toBeVisible();
  await page.getByRole('button', { name: 'One round fewer' }).click();
  await page.getByRole('button', { name: 'One round fewer' }).click();
  await expect(page.getByText(/Then 1 coach round for 1 coach\./)).toBeVisible();
  await page.getByRole('button', { name: 'Start the draft' }).click();
  await expect(page.getByText(/^Students · round 1 of 1 · pick 1/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Draft coach Aliyah Grant on Yellow' })).toBeDisabled();

  const picks: [string, string][] = [['Marcus Webb', 'Yellow'], ['Chloe Sanborn', 'Red'], ['Devon Ruiz', 'Blue'], ['Priya Nair', 'Green']];
  for (const [who, squad] of picks) {
    await expect(page.getByText('On the clock: ' + squad)).toBeVisible();
    await page.getByRole('button', { name: 'Draft ' + who + ' on ' + squad }).click();
  }
  await expect(page.getByText('Priya Nair to Green. On to the coaches.')).toBeVisible();
  await expect(page.getByText('On the clock: Yellow')).toBeVisible();
  await expect(page.getByText(/^Coaches · round 1 of 1 · pick 1 · 5 of 8 overall · 1 coach left/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Picks so far' }).getByRole('listitem')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Draft Owen Kessler on Yellow' })).toBeDisabled();

  await page.getByRole('button', { name: 'Draft coach Aliyah Grant on Yellow' }).click();
  await expect(page.getByText('Aliyah Grant to Yellow. That’s the draft.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start the draft' })).toBeVisible();
  const yellow = page.getByRole('group', { name: 'Drafted by Yellow' });
  await expect(yellow).toContainText('Students: Marcus Webb');
  await expect(yellow).toContainText('Coaches: Aliyah Grant');
  await expect(page.getByRole('group', { name: 'Drafted by Red' })).toContainText('Coaches: —');
  await expect(page.getByText('Every coach has a squad.')).toBeVisible();
  /* Two students the single round didn't reach are still waiting. */
  await expect(page.getByText('2 in the pool.', { exact: false })).toBeVisible();
});

test('the recording overlay settings move the scoreboard on the preview and stick', async ({ page }) => {
  await page.goto('/console?tab=overlay');
  await ready(page);
  await expect(page.getByRole('img', { name: /bottom, 100% size/ })).toBeVisible();
  await page.getByRole('group', { name: 'Where it sits' }).getByRole('button', { name: 'Top' }).click();
  await page.getByRole('checkbox', { name: 'Game clock' }).uncheck();
  await page.reload();
  await ready(page);
  await expect(page.getByRole('img', { name: /top, 100% size/ })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Game clock' })).not.toBeChecked();
});

test('the scoreboard drags to anywhere on the clip, nudges, and a preset puts it back in line', async ({ page }) => {
  await page.goto('/console?tab=overlay');
  await ready(page);
  const preview = page.getByRole('img', { name: /^Preview of the scoreboard on a clip/ });
  const at = () => page.evaluate(() => JSON.parse(localStorage.getItem('squadrise_demo_v1') ?? '{}').config?.overlay?.at ?? null);
  const r = (await preview.boundingBox())!;
  /* The standard board sits bottom-left of the 1280×720 frame; pick it up there. */
  const fx = (x: number) => r.x + (x / 1280) * r.width;
  const fy = (y: number) => r.y + (y / 720) * r.height;
  await page.mouse.move(fx(120), fy(640));
  await page.mouse.down();
  await page.mouse.move(fx(560), fy(300), { steps: 8 });
  await page.mouse.move(fx(700), fy(180), { steps: 8 });
  await page.mouse.up();
  await expect(page.getByRole('img', { name: /placed by hand, 100% size/ })).toBeVisible();
  await expect(page.getByText('Placed by hand — a preset puts it back in line.')).toBeVisible();
  await expect.poll(at).not.toBeNull();
  const placed = (await at()) as { x: number; y: number };
  expect(placed.x).toBeGreaterThan(0.5);
  expect(placed.y).toBeLessThan(0.3);

  await page.getByRole('button', { name: 'Nudge it down' }).click();
  await expect.poll(async () => ((await at()) as { y: number }).y).toBeGreaterThan(placed.y);
  await page.reload();
  await ready(page);
  await expect(page.getByRole('img', { name: /placed by hand/ })).toBeVisible();

  await page.getByRole('group', { name: 'Where it sits' }).getByRole('button', { name: 'Bottom' }).click();
  await expect(page.getByRole('img', { name: /bottom, 100% size/ })).toBeVisible();
  await expect.poll(at).toBeNull();
});

test('Setup says what this server has switched on, and what each missing service needs', async ({ page }) => {
  await page.goto('/console?tab=setup');
  await ready(page);
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'What this server has switched on' }) });
  await expect(section.getByText(/^This is the demo, so none of it is needed here\./)).toBeVisible();
  await expect(section.getByText(/^\d of 7 switched on$/)).toBeVisible();
  const own = section.getByRole('listitem').filter({ hasText: 'Your own ministry, with sign-in' });
  await expect(own).toContainText('Off');
  await expect(own).toContainText('Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY · README › Running against Supabase');
  await expect(section.getByRole('listitem').filter({ hasText: 'Push to phones' })).toContainText('Notifications reach phones with the app closed.');
});

test('the console opens on Home, and Export everything hands over one file', async ({ page }) => {
  await page.goto('/console');
  await ready(page);
  await expect(page.getByText(/You’re signed in as Ministry Leader at Grace Community Students/)).toBeVisible();
  await expect(page.getByText('Week 9 of 9')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export everything' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^grace-community-students-\d{4}-\d{2}-\d{2}\.json$/);
});

test('media spots run in the weeks picked and show on the season plan', async ({ page }) => {
  await page.goto('/console?tab=media');
  await ready(page);
  await expect(page.getByRole('radiogroup', { name: 'Clips in the album' })).toBeVisible();
  await page.getByRole('button', { name: 'Add spot' }).click();
  const spot = page.getByRole('group', { name: 'Spot: Untitled' });
  await spot.getByLabel('Type', { exact: true }).fill('Sponsor read');
  await spot.getByLabel('Title', { exact: true }).fill('Pizza night thanks');
  await spot.getByLabel('Title', { exact: true }).press('Enter');
  const named = page.getByRole('group', { name: 'Spot: Pizza night thanks' });
  await named.getByRole('button', { name: 'None' }).click();
  await named.getByRole('button', { name: 'Pizza night thanks, week 9' }).click();
  await expect(named.getByText('Runs: Week 9')).toBeVisible();

  await page.goto('/dashboard/season-plan');
  await ready(page);
  await expect(page.getByText('Pizza night thanks')).toBeVisible();
  await expect(page.getByText('Blaze intro dance').first()).toBeVisible();

  await page.goto('/dashboard/media');
  await ready(page);
  const tonight = page.getByRole('region', { name: 'Tonight’s spots' });
  await expect(tonight.getByText('Pizza night thanks')).toBeVisible();
  await expect(tonight.getByText('Fall retreat promo')).toBeVisible();
});

test('an award voting window set in the console holds on the phone', async ({ page }) => {
  await page.goto('/console?tab=awards');
  await ready(page);
  const mvp = page.getByRole('group', { name: 'Award: MVP' });
  await expect(mvp.getByText(/^Open · closes after/)).toBeVisible();
  await mvp.getByLabel('Voting starts').fill('2099-01-01');
  await expect(mvp.getByText('Scheduled · starts Jan 1')).toBeVisible();

  await page.goto('/dashboard/awards');
  await ready(page);
  await expect(page.getByText('Voting hasn’t opened yet.')).toBeVisible();
  await expect(page.getByText(/Scheduled · starts Jan 1/)).toBeVisible();

  await page.goto('/console?tab=awards');
  await ready(page);
  await page.getByRole('group', { name: 'Award: MVP' }).getByRole('button', { name: 'Clear dates' }).click();
  await expect(page.getByRole('group', { name: 'Award: MVP' }).getByText('Open', { exact: true })).toBeVisible();
});

test('the console calendar approves a proposal and its event types reach the phone composer', async ({ page }) => {
  await page.goto('/console?tab=calendar');
  await ready(page);
  await page.getByRole('button', { name: 'Approve Reign bowling night' }).click();
  await expect(page.getByRole('button', { name: 'Approve Reign bowling night' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Add event type' }).click();
  const type = page.getByRole('group', { name: 'Event type: New event' });
  await type.getByLabel('Name', { exact: true }).fill('Lock-in');
  await type.getByLabel('Name', { exact: true }).press('Enter');
  const lockIn = page.getByRole('group', { name: 'Event type: Lock-in' });
  await lockIn.getByLabel('Where', { exact: true }).fill('Fellowship hall');
  await lockIn.getByLabel('Where', { exact: true }).press('Enter');
  await expect(lockIn.getByLabel('Where', { exact: true })).toHaveValue('Fellowship hall');

  await page.goto('/dashboard/calendar');
  await ready(page);
  await page.getByRole('button', { name: /Event$/ }).click();
  await page.getByRole('button', { name: 'Lock-in' }).click();
  await expect(page.getByLabel('Event name')).toHaveValue('Lock-in');
  await expect(page.getByLabel('Where')).toHaveValue('Fellowship hall');
});

test('notification defaults set in the console are what a phone starts with', async ({ page }) => {
  await page.goto('/console?tab=notifs');
  await ready(page);
  await page.getByRole('checkbox', { name: /Weekly summary/ }).uncheck();
  await expect(page.getByText('11 of 12 on')).toBeVisible();

  await page.goto('/dashboard/notifications');
  await ready(page);
  await expect(page.getByText(/summary ready/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Notification settings' }).click();
  const weekly = page.getByRole('button', { name: /Weekly summary/ });
  await expect(weekly).toHaveAttribute('aria-pressed', 'false');
  await weekly.click();
  await expect(weekly).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back to the ministry’s settings' }).click();
  await expect(weekly).toHaveAttribute('aria-pressed', 'false');
});

test('console small groups: a template becomes a guide, and a guide for some squads hides from the rest', async ({ page, context, baseURL }) => {
  await page.goto('/console?tab=groups');
  await ready(page);
  await page.getByRole('button', { name: /^Icebreaker Night/ }).click();
  const editor = page.getByRole('region', { name: 'Small group editor' });
  await expect(editor.getByLabel('Title')).toHaveValue('Week 9 · Icebreaker Night');
  await editor.getByRole('button', { name: 'Save guide' }).click();
  await expect(page.getByRole('group', { name: 'Guide: Week 9 · Icebreaker Night' })).toBeVisible();

  await page.getByRole('button', { name: 'Duplicate Week 8 · Handling pressure' }).click();
  await expect(page.getByRole('group', { name: 'Guide: Week 8 · Handling pressure (copy)' })).toBeVisible();
  await page.getByRole('button', { name: 'Save as template Week 8 · Handling pressure', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Handling pressure\s*3 screens/ })).toBeVisible();

  await page.getByRole('group', { name: 'Squads for Week 8 · Handling pressure', exact: true }).getByRole('button', { name: 'Red' }).click();
  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/season-plan?tab=groups');
  await ready(page);
  await expect(page.getByText('Week 9 · Icebreaker Night')).toBeVisible();
  await expect(page.getByText('Week 8 · Handling pressure', { exact: true })).toHaveCount(0);
});

test('a lesson draft from Claude is reviewed before it saves, with a challenge per squad', async ({ page }) => {
  await page.route('**/api/small-groups/draft', (route) =>
    route.fulfill({
      json: {
        dropped: 1,
        challenges: [{ id: 'dc1', kind: 'Team', title: 'One good work nobody sees', body: 'Tell the squad next week.', pointsLabel: '', status: 'Not started', done: false, team: 'red', weeks: [9] }],
        group: { id: 'dg1', title: 'Made on purpose', notes: 'Split by grade.', weekNumber: 9, screens: [{ id: 'ds1', type: 'scripture', title: 'Read it', body: 'Read it aloud, one verse each.', ref: 'Ephesians 2:8–10' }] }
      }
    })
  );
  await page.goto('/console?tab=groups');
  await ready(page);
  await page.getByRole('button', { name: 'Passage only' }).click();
  await page.getByLabel('Passage').fill('Ephesians 2:1–10');
  await page.getByRole('button', { name: 'Generate draft' }).click();
  await expect(page.getByRole('heading', { name: 'Made on purpose' })).toBeVisible();
  await expect(page.getByText('One part broke the rules')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Guide: Made on purpose' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Save the guide' }).click();
  await expect(page.getByRole('group', { name: 'Guide: Made on purpose' })).toBeVisible();
  await page.goto('/console?tab=challenges');
  await ready(page);
  await expect(page.locator('input[value="One good work nobody sees"]')).toBeVisible();
});

test('console access requests: change and approve as another role, or deny', async ({ page }) => {
  await page.goto('/console?tab=people');
  await ready(page);
  const chris = page.getByRole('group', { name: 'Request from Chris Sandoval' });
  /* The email leaders get, in the same words the server sends. */
  await chris.getByRole('button', { name: 'See the email notification' }).click();
  await expect(chris.getByText('Access request: Chris Sandoval (Coach) at Grace Community Students')).toBeVisible();
  await expect(chris.getByText(/On a live ministry this goes to every leader and owner/)).toBeVisible();
  await chris.getByLabel('Or assign Chris Sandoval as').selectOption({ label: 'Scorekeeper' });
  await chris.getByRole('button', { name: 'Change & approve Chris Sandoval as Scorekeeper' }).click();
  await expect(page.getByText(/^Approved as Scorekeeper \(asked for Coach\) by .+ · [A-Z][a-z]{2} \d{1,2}, \d{1,2}:\d{2} [AP]M$/)).toBeVisible();
  await page.getByRole('group', { name: 'Request from Renee Boyd' }).getByRole('button', { name: 'Deny Renee Boyd' }).click();
  await expect(page.getByText('Nothing pending right now.')).toBeVisible();
  await expect(page.getByText('Denied', { exact: true })).toBeVisible();

  await page.goto('/dashboard/audit');
  await ready(page);
  await page.getByRole('button', { name: /Activity/ }).click();
  await expect(page.getByText('Approved Chris Sandoval as Scorekeeper (asked for Coach)')).toBeVisible();
});

test('console live control sets off an effect on the room screen and edits the effect buttons', async ({ page }) => {
  await page.goto('/console?tab=live');
  await ready(page);
  await page.getByRole('group', { name: 'Effect', exact: true }).getByRole('button', { name: 'Freeze' }).click();
  await page.getByRole('group', { name: 'Used by', exact: true }).getByRole('button', { name: 'Red' }).click();
  await page.getByRole('group', { name: 'Applies to', exact: true }).getByRole('button', { name: 'Blue' }).click();
  await page.getByRole('button', { name: 'Trigger on screen' }).click();
  await expect(page.getByText('Freeze on Blue')).toBeVisible();

  const fog = page.getByRole('group', { name: 'Effect: Fog Out' });
  await fog.getByLabel('Name', { exact: true }).fill('Blackout');
  await fog.getByLabel('Name', { exact: true }).press('Enter');
  await expect(page.getByRole('group', { name: 'Effect: Blackout' })).toBeVisible();

  await page.goto('/projector');
  await ready(page);
  const banner = page.getByRole('status').filter({ hasText: 'Freeze' });
  await expect(banner).toContainText('on Blue');
  await expect(banner).toContainText('Red used it');
});

test('console student search opens a student’s card, and Edit on People finds them', async ({ page }) => {
  await page.goto('/console');
  await ready(page);
  await page.getByRole('combobox', { name: 'Search students by name' }).fill('ellison');
  await page.getByRole('option', { name: /Ellison Reid/ }).click();
  const card = page.getByRole('dialog', { name: 'Student: Ellison Reid' });
  await expect(card.getByText('Points this season')).toBeVisible();
  await expect(card.getByText('Recent points')).toBeVisible();
  await card.getByRole('link', { name: 'Edit on People' }).click();
  await expect(page).toHaveURL(/tab=people&q=Ellison/);
  await expect(page.getByLabel('Search the roster')).toHaveValue('Ellison Reid');
});

test('goal scoring: goals credited to a scorer, taken back, an MVP, and the room screen', async ({ page }) => {
  await page.goto('/console?tab=live');
  await ready(page);
  const goals = page.getByRole('region', { name: 'Goal scoring' });
  await goals.getByRole('button', { name: 'Off' }).click();
  await goals.getByRole('button', { name: 'Goal for Red' }).click();
  const sheet = page.getByRole('dialog', { name: 'Log a goal' });
  await sheet.getByLabel('Who scored').selectOption({ index: 1 });
  const scorer = await sheet.getByLabel('Who scored').inputValue();
  await sheet.getByRole('button', { name: /Log the goal/ }).click();
  await expect(goals.getByLabel('Red goals')).toHaveText('1');
  await goals.getByRole('button', { name: 'Goal for Red' }).click();
  await page.getByRole('dialog', { name: 'Log a goal' }).getByRole('button', { name: /Log the goal/ }).click();
  await expect(goals.getByLabel('Red goals')).toHaveText('2');
  await goals.getByRole('button', { name: 'Take back Red’s last goal' }).click();
  await expect(goals.getByLabel('Red goals')).toHaveText('1');
  await goals.getByLabel('MVP of the game').selectOption(scorer);
  await goals.getByRole('button', { name: 'Name MVP' }).click();
  await expect(goals.getByText(scorer)).toBeVisible();

  await page.getByRole('combobox', { name: 'Search students by name' }).fill(scorer);
  await page.getByRole('option', { name: new RegExp(scorer) }).click();
  await expect(page.getByRole('dialog', { name: 'Student: ' + scorer }).getByText(/1 goal · 0 assists · MVP once/)).toBeVisible();

  await page.goto('/projector');
  await ready(page);
  await expect(page.getByLabel('Goals this game')).toBeVisible();
});

test('tournament bracket: seeded from the standings, winners advance and pay once, corrections start later rounds over', async ({ page }) => {
  await page.goto('/console?tab=scoring');
  await ready(page);
  const br = page.getByRole('region', { name: 'Tournament bracket' });
  await br.getByRole('button', { name: 'Turn on tournament mode' }).click();
  await br.getByRole('button', { name: 'Yellow wins semifinal match 1' }).click();
  await br.getByRole('button', { name: 'Blue wins semifinal match 2' }).click();
  await br.getByRole('button', { name: 'Yellow wins final match 1' }).click();
  await expect(br.getByText('Yellow wins the tournament')).toBeVisible();

  await page.goto('/projector');
  await ready(page);
  await expect(page.getByLabel('Tournament')).toContainText('Yellow wins the tournament');

  await page.goto('/console?tab=scoring');
  await ready(page);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('region', { name: 'Tournament bracket' }).getByRole('button', { name: 'Red wins semifinal match 1' }).click();
  await expect(page.getByText('Yellow wins the tournament')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Tournament bracket' }).getByRole('button', { name: 'Red wins final match 1' })).toBeEnabled();
});

test('reports at a glance: views turn off and stay off, and a week shows its value on focus', async ({ page }) => {
  await page.goto('/console?tab=reports');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Attendance over the season' })).toBeVisible();
  await page.getByRole('img', { name: /^Week 1: \d+%$/ }).focus();
  await expect(page.getByRole('tooltip')).toContainText('Week 1');
  await page.getByRole('group', { name: 'Views shown' }).getByRole('button', { name: 'Squad rosters' }).click();
  await expect(page.getByRole('heading', { name: 'Squad rosters' })).toHaveCount(0);
  await page.reload();
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Squad rosters' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Squad trends' })).toBeVisible();
});

test('past seasons: record how this season finished, and it shows in Reports', async ({ page }) => {
  await page.goto('/console?tab=season');
  await ready(page);
  const past = page.locator('section', { has: page.getByRole('heading', { name: 'Past seasons' }) });
  await expect(past.getByRole('cell', { name: 'Fall 2026' })).toHaveCount(0);
  await past.getByRole('button', { name: 'Record how it finished' }).click();
  await expect(past.getByRole('cell', { name: 'Fall 2026' })).toBeVisible();
  await expect(past.getByRole('button', { name: 'Update the record' })).toBeVisible();

  await page.goto('/console?tab=reports');
  await ready(page);
  const view = page.locator('section', { has: page.getByRole('heading', { name: 'Past seasons' }) });
  await expect(view.getByRole('cell', { name: 'Spring 2026' })).toBeVisible();
  await expect(view.getByRole('cell', { name: 'Fall 2026' })).toBeVisible();
});

test('the dynasty setting decides the next season: a new draft puts everyone back in the pool, captains too', async ({ page }) => {
  const asked: string[] = [];
  page.on('dialog', (dl) => {
    asked.push(dl.message());
    void dl.accept();
  });
  await page.goto('/console?tab=draft');
  await ready(page);
  const dynasty = page.getByRole('checkbox', { name: /Dynasty — rosters carry over each season/ });
  await expect(dynasty).not.toBeChecked();
  await expect(page.getByText('6 in the pool.', { exact: false })).toBeVisible();
  await dynasty.check();
  await expect(page.getByText('When the next season goes live, every squad keeps its students. Rivalries carry over.')).toBeVisible();
  await dynasty.uncheck();
  await expect(page.getByText('When the next season goes live, everyone goes back in the pool for a new draft.')).toBeVisible();

  /* The live season now says so, and a season started from it carries it on. */
  await page.goto('/console?tab=season');
  await ready(page);
  const fall = page.locator('div.flex-wrap', { hasText: 'Fall 2026' }).filter({ has: page.getByText('Live', { exact: true }) });
  await fall.getByRole('button', { name: 'Start next season from this' }).click();
  await expect(page.getByText('Every student goes back into the draft pool for draft night, captains too.')).toBeVisible();
  await expect(page.getByText('Draft night — captains pick')).toBeVisible();
  await page.getByRole('button', { name: 'Save and make it live' }).click();
  await expect(page.getByText(/is live\. .* Everyone’s in the draft pool for draft night\./)).toBeVisible();
  expect(asked.at(-1)).toContain('Every student goes back into the draft pool for draft night, captains too.');

  await page.goto('/console?tab=draft');
  await ready(page);
  await expect(page.getByText('Isaac Lindsey')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Place Isaac Lindsey' })).toBeVisible();
  await expect(page.getByText(/^\d{2,} in the pool\./)).toBeVisible();
  await page.goto('/console?tab=people');
  await ready(page);
  await expect(page.getByRole('checkbox', { name: 'Isaac Lindsey is a captain' })).not.toBeChecked();
});

test('game setup: the format in a line, a saved place, who reads the rules, and a game kept to run again', async ({ page, context, baseURL }) => {
  await page.goto('/console?tab=scoring');
  await ready(page);
  await page.getByRole('group', { name: 'Segments per game' }).getByRole('button', { name: 'Rounds' }).click();
  await page.getByRole('group', { name: 'What ends a round' }).getByRole('button', { name: 'Time on the clock' }).click();
  await page.getByRole('button', { name: 'More: Points to win' }).click();
  await expect(page.getByText(/3 rounds × 5 min — the scoreboard runs a clock · first to 1 · 8 on the field/)).toBeVisible();

  await page.getByLabel('Or type a new one').fill('North gym');
  await page.getByRole('button', { name: 'Save place' }).click();
  await expect(page.getByRole('button', { name: 'Remove North gym from this game' })).toBeVisible();

  await page.getByRole('group', { name: 'The rules are visible to' }).getByRole('button', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'Save this game to run again' }).click();
  await expect(page.getByLabel('Load a saved game')).toBeVisible();

  await as(context, 'member', baseURL!);
  await page.goto('/dashboard/game-rules');
  await ready(page);
  await expect(page.getByText(/3 rounds × 5 min/)).toBeVisible();
  await expect(page.getByText(/sharing the full rules with/)).toBeVisible();
});

test('game setup puts the game on the calendar for its next night, and again updates that one entry', async ({ page, context, baseURL }) => {
  await page.goto('/console?tab=scoring');
  await ready(page);
  const night = shortDay(demoNight());
  /* The demo's week 9 is already on the calendar: the game goes on that entry. */
  await expect(page.getByText('Week 9 is on the calendar already — this puts Pipeline relay on it, with when and where, for everyone.')).toBeVisible();
  await page.getByRole('button', { name: 'Save & add to calendar' }).click();
  await expect(page.getByText('Week 9 · Pipeline relay is on the calendar for everyone, ' + night + '.')).toBeVisible();
  await expect(page.getByText('Added to calendar ✓ · ' + night + ' at 6:45pm')).toBeVisible();

  /* Moved outside: the same entry changes, no second one appears. */
  await page.getByLabel('Offsite address (overrides the home venue)').fill('Riverside Park');
  await page.getByLabel('Offsite address (overrides the home venue)').press('Enter');
  await page.getByRole('button', { name: 'Update it on the calendar' }).click();
  await expect(page.getByText('The calendar has the changes.')).toBeVisible();

  await as(context, 'parent', baseURL!);
  await page.goto('/dashboard/calendar');
  await ready(page);
  await expect(page.getByText('Pipeline relay')).toHaveCount(1);
  const entry = page.getByRole('link', { name: /^Week 9 · Pipeline relay Wed 6:45pm · Riverside Park/ });
  await expect(entry).toBeVisible();
  await expect(entry).toContainText('42 going');
});

test('a category with its own starting base scores at its own number', async ({ page }) => {
  await page.goto('/console?tab=scoring');
  await ready(page);
  const visitors = page.getByRole('group', { name: 'Category: Visitors' });
  await visitors.getByLabel('Starting base').fill('1200');
  await visitors.getByLabel('Starting base').press('Enter');
  await expect(visitors.getByText('Its own number')).toBeVisible();
  await expect(visitors.getByText(/Week 1 1,200 → week 9 1,968/)).toBeVisible();

  await page.goto('/dashboard/score');
  await ready(page);
  await page.getByRole('button', { name: /^Red/ }).first().click();
  await page.getByRole('button', { name: /^Visitors/ }).click();
  await expect(page.getByRole('button', { name: '+1,968' })).toBeVisible();
  await page.getByRole('button', { name: /^General/ }).click();
  await expect(page.getByRole('button', { name: '+1,476' })).toBeVisible();
});

test('game rules drafted from notes are shown first and used only on request', async ({ page }) => {
  await page.route('**/api/game/rules-draft', (route) =>
    route.fulfill({ json: { title: 'Sock wars', rules: 'Each squad starts behind its line.\n\nHit below the shoulders and they sit out.', format: { segment: 'rounds', count: 3, minutes: 4, ends: 'clock', scoring: 'goals', toWin: null, maxPlayers: 8 } } })
  );
  await page.goto('/console?tab=scoring');
  await ready(page);
  await page.getByLabel('Notes about the game').fill('Throw rolled-up socks. Three rounds of four minutes. Eight a side.');
  await page.getByRole('button', { name: 'Draft the rules' }).click();
  await expect(page.getByText('Suggested format: 3 rounds × 4 min')).toBeVisible();
  await page.getByRole('button', { name: 'Use these rules and format' }).click();
  await expect(page.getByRole('textbox', { name: /^Rules/ })).toHaveValue(/Each squad starts behind its line/);
  await expect(page.getByText(/3 rounds × 4 min — the scoreboard runs a clock · 8 on the field\. Players see this/)).toBeVisible();
});

test('a run sheet scheduled to publish goes out on its own once it is due', async ({ page }) => {
  /* The morning of the demo's night: "the day before" has already passed. */
  await page.clock.setSystemTime(new Date(demoNight() + 'T09:00:00'));
  await page.goto('/console?tab=huddle');
  await ready(page);
  await page.getByRole('button', { name: 'Publish on a schedule' }).click();
  await page.getByLabel('When').selectOption({ label: 'The day before' });
  await page.getByLabel('At', { exact: true }).fill('00:00');
  await expect(page.getByText('Goes out Tuesday, the day before, at 12:00 AM.')).toBeVisible();
  await page.getByRole('button', { name: 'Schedule it' }).click();
  /* Tuesday has passed, so it goes at once. */
  await expect(page.getByRole('button', { name: 'Publish on a schedule' })).toBeVisible();
  await page.goto('/dashboard/audit');
  await ready(page);
  await page.getByRole('button', { name: /Activity/ }).click();
  await expect(page.getByText(/Published the run sheet on schedule/)).toBeVisible();
});

test('the screen map prints every More row with the roles that see it', async ({ page }) => {
  await page.goto('/console?tab=walkthrough');
  await ready(page);
  await expect(page.getByRole('heading', { name: 'Screen map' })).toBeVisible();
  const index = page.getByRole('region', { name: 'The More index, by role' });
  const submit = index.getByRole('row', { name: /Submit Points/ });
  await expect(submit).toContainText('submit · /dashboard/submit-points');
  /* After the row label come Leader, Owner, Scorekeeper, Coach, Captain, Member: a team member can’t submit points. */
  await expect(submit.getByRole('cell').nth(6)).toContainText('Hidden');
  await expect(submit.getByRole('cell').nth(5)).toContainText('Shows');
  await expect(page.getByRole('region', { name: 'The tab bar, by role' }).getByRole('row', { name: /Your role/ })).toContainText('Console');
  await expect(page.getByText('from the QR code on Night recap').first()).toBeVisible();
});

test('the field map takes a square brush and text labels, and players see it', async ({ page }) => {
  await page.goto('/console?tab=scoring');
  await ready(page);
  const pad = page.getByLabel('Field map drawing pad');
  await pad.scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Square brush' }).click();
  await expect(page.getByRole('button', { name: 'Square brush' })).toHaveAttribute('aria-pressed', 'true');
  const box = (await pad.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 40);
  await page.mouse.down();
  await page.mouse.move(box.x + 160, box.y + 90, { steps: 6 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await expect(page.getByText('Tap the map where a label goes')).toBeVisible();
  await pad.click({ position: { x: 60, y: 120 } });
  await page.getByLabel('Label on the map').fill('Base A');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Label on the map')).toHaveCount(0);
  /* The label really landed in the pixels, not just in a box over them. */
  const inked = await pad.evaluate((cv: HTMLCanvasElement) => {
    const r = cv.getBoundingClientRect();
    const sx = cv.width / r.width;
    const d = cv.getContext('2d')!.getImageData(Math.round(60 * sx), Math.round(120 * sx), Math.round(60 * sx), Math.round(30 * sx)).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 120) n++;
    return n;
  });
  expect(inked).toBeGreaterThan(20);
  await page.getByRole('button', { name: 'Save map' }).click();
  await expect(page.getByRole('button', { name: 'Save map' })).toBeDisabled();
  await page.goto('/dashboard/game-rules');
  await ready(page);
  await expect(page.getByRole('img', { name: 'Field map' })).toBeVisible();
});

test('the whole horizon: a plan of seasons, a year confirmed, and a season with no points runs without a board', async ({ page, context, baseURL }) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('/console?tab=season');
  await ready(page);
  const plan = page.locator('section', { has: page.getByRole('heading', { name: 'Build the whole horizon at once' }) });
  await plan.getByLabel('Years').fill('2');
  await plan.getByLabel('First Winter/Spring night').fill('2027-01-04');
  await plan.getByRole('button', { name: 'Build 2 years' }).click();
  await expect(page.getByText('2 years built — 6 seasons, 2 of them scored. Each year stays a draft until you confirm it.')).toBeVisible();
  await expect(plan.getByText('6 seasons · 2 scored · 2027–2028')).toBeVisible();
  await expect(plan.getByText('Summer 2027')).toBeVisible();
  await expect(plan.getByText(/8 weeks · starts Jun 9, 2027 · Draft/)).toBeVisible();
  await expect(plan.getByRole('button', { name: 'Make live' })).toHaveCount(0);

  await plan.getByRole('button', { name: 'Confirm 2027' }).click();
  await expect(page.getByText('2027 confirmed. Those seasons are ready — make one live when its first night comes.')).toBeVisible();
  const summer = plan.locator('div.flex-wrap', { hasText: 'Summer 2027' });
  await expect(summer.getByText('No scoring')).toBeVisible();
  await summer.getByRole('button', { name: 'Make live' }).click();
  await expect(page.getByText('Summer 2027 is live.', { exact: false })).toBeVisible();

  /* On the phone: no leaderboard, no point entry. */
  await as(context, 'coach', baseURL!);
  await page.goto('/dashboard');
  await ready(page);
  await expect(page.getByRole('note').filter({ hasText: 'Summer 2027 is regular programming' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /Score/ })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Bible' })).toBeVisible();
  await page.goto('/dashboard/score');
  await ready(page);
  await expect(page.getByRole('status').filter({ hasText: 'No leaderboard this season' })).toBeVisible();
  await page.goto('/dashboard/more');
  await ready(page);
  await expect(page.getByRole('link', { name: /^Races/ })).toHaveCount(0);
  /* Attendance is still the record of who came — it just pays nothing. */
  await page.goto('/dashboard/coach-view');
  await ready(page);
  await expect(page.getByText('No points this season · regular programming')).toBeVisible();
  await expect(page.getByText('Award points')).toHaveCount(0);
  await page.getByRole('button', { name: 'Everyone’s here' }).click();
  await page.getByRole('button', { name: 'Post attendance' }).click();
  await expect(page.getByText(/checked in\. No points this season — attendance is on the record\./)).toBeVisible();
  await as(context, 'captain', baseURL!);
  await page.goto('/dashboard/captain-view');
  await ready(page);
  await expect(page.getByText('No points this season · regular programming')).toBeVisible();
  await expect(page.getByText('Who is carrying the squad')).toHaveCount(0);

  /* Clearing the plan leaves the season that's running. */
  await as(context, 'leader', baseURL!);
  await page.goto('/console?tab=season');
  await ready(page);
  await plan.getByRole('button', { name: 'Clear the plan' }).click();
  await expect(page.getByText('Plan cleared. Saved and running seasons were left alone.')).toBeVisible();
  await expect(page.getByText('Summer 2027').first()).toBeVisible();
});

test('a saved report can be copied, leaving the original as it was', async ({ page }) => {
  await page.goto('/console?tab=reports');
  await ready(page);
  await page.getByRole('button', { name: 'Who is slipping away' }).click();
  await page.getByRole('button', { name: 'Save report' }).click();
  await page.getByRole('button', { name: 'Duplicate Who is slipping away' }).click();
  await expect(page.getByText('Copied — change the copy, keep the original.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Edit report' })).toBeVisible();
  await page.getByRole('button', { name: 'Save report' }).click();
  await expect(page.getByRole('button', { name: 'Edit Who is slipping away (copy)' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Edit Who is slipping away', exact: true })).toBeVisible();
});

test('a run sheet saved to a later night waits on the shelf, and can be tonight’s again', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('/console?tab=huddle');
  await ready(page);
  const built = page.locator('section', { has: page.getByRole('heading', { name: 'Nights you’ve already built' }) });
  await expect(built.getByText('none yet')).toBeVisible();
  await built.getByLabel('What to call it').fill('Nerf night');
  await built.getByRole('button', { name: /^Save tonight’s sheet to / }).click();
  await expect(page.getByText(/^Saved to .+\. When that night comes, it’s the run sheet\.$/)).toBeVisible();
  await expect(built.getByText('Nerf night')).toBeVisible();
  await expect(built.getByText('1 night ahead')).toBeVisible();
  await expect(built.getByRole('button', { name: /^Replace .+’s sheet$/ })).toBeVisible();

  await built.getByRole('button', { name: 'Use for tonight' }).click();
  await expect(page.getByText('“Nerf night” is tonight’s sheet now. Publish it when it’s right.')).toBeVisible();

  await built.getByRole('button', { name: /^Delete the sheet saved for / }).click();
  await expect(built.getByText('Nerf night')).toHaveCount(0);
  await expect(built.getByText('none yet')).toBeVisible();
});

test('the template library exports the templates, with nobody’s name on a run sheet', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await page.goto('/console?tab=huddle');
  await ready(page);
  await page.locator('section', { has: page.getByRole('heading', { name: 'Nights you’ve already built' }) }).getByRole('button', { name: /^Save tonight’s sheet to / }).click();
  await page.goto('/console');
  await ready(page);
  const lib = page.locator('section', { has: page.getByRole('heading', { name: 'Your template library' }) });
  await expect(lib.getByRole('link', { name: /Night outlines\s*1 saved/ })).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), lib.getByRole('button', { name: 'Export the templates' }).click()]);
  expect(file.suggestedFilename()).toMatch(/^squadrise-templates-\d{4}-\d{2}-\d{2}\.json$/);
  const body = JSON.parse(await (await import('node:fs/promises')).readFile((await file.path())!, 'utf8'));
  expect(body.kind).toBe('templates');
  expect(body.folders.events.length).toBeGreaterThan(0);
  expect(body.folders.nights).toHaveLength(1);
  expect(body.folders.nights[0].items.every((it: { who: string; assignedTo: unknown }) => it.who === '' && it.assignedTo === null)).toBe(true);
  expect(JSON.stringify(body)).not.toContain('Ellison Reid');
  await expect(page.getByText(/^\d+ templates exported\.$/)).toBeVisible();

  /* Read back in, as another ministry would: beside ours, nights left out. */
  await lib.locator('input[type=file]').setInputFiles((await file.path())!);
  await expect(page.getByText(/^Imported .*season build.*\. Night outlines stay out — they’re dated to another ministry’s nights\.$/)).toBeVisible();
  await lib.locator('input[type=file]').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}') });
  await expect(page.getByText('That file isn’t a SquadRise template export. Export one from Console › Home, then import it here.')).toBeVisible();
});

test('a named album and its note show on the phone’s Media screen', async ({ page }) => {
  await page.goto('/console?tab=media');
  await ready(page);
  const albums = page.locator('section', { has: page.getByRole('heading', { name: 'Albums' }) });
  await expect(albums.getByRole('group', { name: 'Album: Capture Cup finals' })).toBeVisible();
  await albums.getByRole('button', { name: 'Name an album' }).click();
  await albums.getByRole('group', { name: 'Album: Photos' }).getByLabel('Title').fill('Pipeline relay night');
  await albums.getByRole('group', { name: 'Album: Photos' }).getByLabel('Title').blur();
  const named = albums.getByRole('group', { name: 'Album: Pipeline relay night' });
  await named.getByLabel('Note for whoever’s capturing').fill('Get the handoffs at the pipe.');
  await named.getByLabel('Note for whoever’s capturing').blur();
  await expect(named.getByLabel('Note for whoever’s capturing')).toHaveValue('Get the handoffs at the pipe.');

  await page.goto('/dashboard/media');
  await ready(page);
  await expect(page.getByText(/^Week \d+ · Pipeline relay night$/)).toBeVisible();
  await expect(page.getByText('Get the handoffs at the pipe.')).toBeVisible();
  await expect(page.getByText('Week 8 · Capture Cup finals')).toBeVisible();
});

test('a lesson can be talked through, and it’s written down to fix before Claude reads it', async ({ page }) => {
  /* The browser's recognizer, played by a stand-in that hears two phrases. */
  await page.addInitScript(() => {
    class FakeRec {
      lang = '';
      interimResults = false;
      continuous = false;
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      start() {
        setTimeout(() => this.onresult?.({ results: [[{ transcript: 'We are reading Ephesians two' }], [{ transcript: 'grace is a gift you do not earn' }]] }), 50);
      }
      stop() {
        setTimeout(() => this.onend?.(), 10);
      }
    }
    Object.assign(window, { SpeechRecognition: FakeRec, webkitSpeechRecognition: FakeRec });
  });
  await page.goto('/console?tab=groups');
  await ready(page);
  const builder = page.locator('section', { has: page.getByRole('heading', { name: 'Build from this week’s lesson' }) });
  await builder.getByRole('button', { name: 'Say it' }).click();
  await builder.getByRole('button', { name: 'Start talking' }).click();
  await expect(builder.getByLabel('Lesson')).toHaveValue('We are reading Ephesians two grace is a gift you do not earn');
  await builder.getByRole('button', { name: 'Stop' }).click();
  await expect(builder.getByText('13 words so far. Fix anything below.')).toBeVisible();
  await expect(builder.getByRole('button', { name: 'Keep talking' })).toBeVisible();
});
