import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Build with synthetic VITE_FIREBASE_* settings before running. The browser
// is isolated: it never contacts Firebase, and all notes are fictional.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = 'http://localhost:4787';
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true,
});

try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    try {
      return route.fulfill({
        body: await readFile('dist/' + path),
        contentType: path.endsWith('.html') ? 'text/html' : 'application/octet-stream',
      });
    } catch {
      return route.fulfill({ status: 404 });
    }
  });
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { get: () => false });
    if (localStorage.getItem('ntk-smoke-fixture')) return;
    localStorage.setItem('ntk-smoke-fixture', 'yes');
    localStorage.setItem('ntk-onboarded', 'true');
    localStorage.setItem('ntk-profile', JSON.stringify({
      name: 'Fictional QA', email: '', initials: 'FQ', createdAt: '2026-01-01',
    }));
  });

  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(origin);
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await page.getByRole('button', { name: 'New Note', exact: true }).first().click();
  await page.getByPlaceholder('Untitled', { exact: true }).fill('Fictional original note');
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem('ntk-notes') || '[]').some((n) => n.title === 'Fictional original note'));
  // Stand in for a completed sync, without sending a write or calling an API.
  await page.evaluate(() => localStorage.removeItem('ntk-sync-queue'));
  await page.reload();
  await page.getByText('Fictional original note', { exact: true }).first().click();
  await page.getByPlaceholder('Untitled', { exact: true }).fill('Fictional offline edit');
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem('ntk-notes') || '[]').some((n) => n.title === 'Fictional offline edit'));
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto(origin);
  const recovered = await reopened.evaluate(() => ({
    note: JSON.parse(localStorage.getItem('ntk-notes') || '[]').find((n) => n.title === 'Fictional offline edit'),
    queued: JSON.parse(localStorage.getItem('ntk-sync-queue') || '[]'),
  }));
  assert.ok(recovered.note, 'note contents survived tab close and reopen');
  assert.equal(recovered.queued.filter((q) => q.noteId === recovered.note.id && q.operation === 'upsert').length, 1,
    'exactly one durable sync intent survived the page closing before the Firebase debounce');
  console.log('PASS: offline edit and pending sync survive close and reopen.');
} finally {
  await browser.close();
}
