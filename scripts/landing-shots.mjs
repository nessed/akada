#!/usr/bin/env node
/**
 * The pictures on the landing page: the real timer, the real Today and the
 * real Coming list, photographed from the app on the night paper with one
 * made-up student in it. Run it again when any of those screens changes, so
 * the page never shows a screen the app no longer has:
 *
 *   echo 'NEXT_PUBLIC_USE_LOCAL_DATA=true' > .env.local
 *   npm run dev -- -p 3300
 *   node scripts/landing-shots.mjs http://localhost:3300
 *
 * Writes public/landing/*.webp at twice the size they are shown, and prints
 * each one's size, for the width and height given to AppShot (app/page.tsx,
 * components/claude/ChatSketch.tsx). Everything is in
 * the browser's own storage, so no account is touched. It needs a Chromium:
 * set CHROMIUM_PATH if Playwright can't find one.
 */

import { mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:3300';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'landing');
/** A Tuesday evening in week 5, so the screens read the same on every run. */
const NOW = new Date(2027, 1, 9, 19, 20, 0);
/** How long the timer has run. The sea comes from the moment it began, so
    this also picks the picture: at 41 minutes a school of fish goes by. */
const SAT_MS = 41 * 60_000 + 32_000;

const day = (offset) => {
  const d = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + offset, 12);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const at = (offset, hour, minute = 0) =>
  new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + offset, hour, minute).toISOString();

const SEMESTER = 'spring';
const courses = [
  ['econ', 'ECON 100', 'Principles of Economics', '#A8B89B', '#E9EEE3', 8],
  ['math', 'MATH 101', 'Calculus I', '#D4A5A5', '#F1E2E2', 6],
  ['cs', 'CS 100', 'Intro to Programming', '#A8BCC9', '#E2EAEF', 6],
  ['ss', 'SS 100', 'Writing and Communication', '#E2B594', '#F4E1D2', 4],
].map(([id, code, name, color, tint, weeklyGoalHours], position) => ({
  id, semesterId: SEMESTER, code, name, color, tint, weeklyGoalHours, position,
  credits: weeklyGoalHours / 2, createdAt: at(-29, 10),
}));

const task = (id, courseId, title, due, more = {}) => ({
  id, courseId, semesterId: SEMESTER, title, dueDate: due == null ? null : day(due), priority: 'medium',
  completed: false, completedAt: null, createdAt: at(-26, 18), ...more,
});
const tasks = [
  task('t1', 'econ', 'Read chapter 4: Supply and demand', 1, { kind: 'reading', pages: 24 }),
  task('t2', 'math', 'Problem set 3', 2, { weight: 4 }),
  task('t3', 'econ', 'Quiz 2', 3, { kind: 'exam', weight: 5 }),
  task('t4', 'cs', 'Assignment 2', 5, { weight: 8 }),
  task('t5', 'ss', 'Essay 1 draft', 8, { weight: 10 }),
  task('t6', 'math', 'Midterm', 18, { kind: 'exam', weight: 25 }),
];

// Four ordinary weeks behind the student, so "your usual" has something to say.
const sessions = [];
for (let back = 28; back > 0; back -= 1) {
  if (back % 7 === 4) continue;
  const c = courses[back % 4];
  sessions.push({
    id: `s${back}`, courseId: c.id, semesterId: SEMESTER, taskId: null, date: day(-back),
    durationSeconds: 45 * 60, note: '', createdAt: at(-back, 18, 45),
  });
}
sessions.push({
  id: 's0', courseId: 'cs', semesterId: SEMESTER, taskId: null, date: day(0),
  durationSeconds: 50 * 60, note: '', createdAt: at(0, 11, 50),
});

const planner = {
  'lums.onboardingComplete': true,
  'lums.userSettings': { displayName: 'Sana', dailyGoalHours: 3, avatarUrl: '' },
  'lums.semesters': [{ id: SEMESTER, label: 'Spring 2027', startDate: '2027-01-11', endDate: '2027-05-14', createdAt: at(-29, 10), isActive: true }],
  'lums.activeSemesterId': SEMESTER,
  'lums.courses': courses,
  'lums.tasks': tasks,
  'lums.sessions': sessions,
};

const started = NOW.getTime() - SAT_MS;
const running = {
  'lums.activeTimer': {
    courseId: 'econ', taskId: null, startedAt: started, startedDate: day(0), accumulatedMs: 0, isPaused: false,
    pausedAt: null, lastSeenAt: NOW.getTime(), lastInputAt: NOW.getTime(), targetSeconds: null, sessionId: 'landing',
    phase: 'focus', breakSeconds: null, cycle: null, sittingStartedAt: started, stretchStartedAt: started,
    segments: [], epoch: 0,
  },
};

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

/** `shown` is the widest the picture is shown at; the file is twice that. */
async function open(path, storage, viewport, shown = 440) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: (shown * 2) / viewport.width, hasTouch: true, isMobile: true });
  // Nothing outside the page being photographed.
  await context.route((url) => url.origin !== new URL(base).origin, (route) => route.abort());
  await context.addInitScript((items) => {
    for (const [key, value] of Object.entries(items)) localStorage.setItem(key, JSON.stringify(value));
  }, storage);
  const page = await context.newPage();
  await page.clock.install({ time: NOW });
  await page.goto(base + path, { waitUntil: 'load' });
  await page.addStyleTag({ content: 'nextjs-portal, nav { display: none !important }' });
  return page;
}

async function save(page, name, clip) {
  await mkdir(out, { recursive: true });
  const file = join(out, `${name}.webp`);
  const { width, height } = await sharp(await page.screenshot({ clip }))
    .webp({ quality: 74, effort: 6, smartSubsample: true })
    .toFile(file);
  console.log(`${name}.webp  ${width}x${height}  ${((await stat(file)).size / 1024).toFixed(1)} KB`);
  await page.context().close();
}

/* The timer, an untimed session: the clock and the sea, without the buttons
   around them, the way full screen shows it. */
{
  const size = { width: 440, height: 520 };
  const page = await open('/timer', { ...planner, ...running }, size);
  const clock = page.getByText(/^41:\d\d$/);
  await clock.waitFor();
  await page.waitForTimeout(5000);
  await clock.evaluate((face) => {
    const block = face.closest('.animate-settle');
    const foot = block.parentElement;
    for (const el of [...foot.children].filter((n) => n !== block)) el.style.display = 'none';
    // Under the clock: when it began and how deep it is, and no more.
    for (const el of [...block.children].slice(3)) el.style.display = 'none';
    foot.style.paddingBottom = '26px';
    foot.previousElementSibling.previousElementSibling.style.display = 'none';
  });
  await page.waitForTimeout(500);
  await save(page, 'timer', { x: 0, y: 0, ...size });
}

/* Today, from its title to the buttons, and the first dates of Coming. */
{
  const top = async (page, text) => Math.round((await page.locator(`:text-is("${text}"):visible`).first().boundingBox()).y);
  const size = { width: 390, height: 1700 };

  const today = await open('/dashboard', planner, size);
  await today.waitForTimeout(3000);
  const start = (await top(today, 'Today')) - 46;
  await save(today, 'today', { x: 0, y: start, width: 390, height: (await top(today, 'Or')) - 26 - start });

  const coming = await open('/dashboard', planner, size);
  await coming.waitForTimeout(3000);
  await save(coming, 'coming', { x: 0, y: (await top(coming, 'Coming')) - 22, width: 390, height: 254 });
}

await browser.close();
