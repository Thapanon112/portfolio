# Simplify Portfolio Implementation Plan

**Goal:** Put the agreed behaviour under test, then remove the code the site does not need, with no visible change to existing projects.

**Spec:** docs/spec.md

**Architecture:** Static site at the repo root. `app.js` reads `projects.json` and renders the shelf and detail views. Playwright tests in `tests/` drive the real page.

## Global Constraints

- The site itself stays plain HTML/CSS/JS: no build step, no runtime library. Playwright is a devDependency only.
- Do not change `projects.json`, `index.html`, images, fonts, texts, colours or layout.
- Existing projects must look the same: full-page screenshots at 1600, 1280, 820 and 375 px wide are pixel-identical before and after Task 2.
- Code comments and test names are in Thai, matching the existing files.
- Touch only the lines a step names. No new features, options or abstractions.

---

### Task 1: Regression tests for the agreed behaviour

**Files:**
- Create: `package.json`, `package-lock.json`, `playwright.config.js`, `tests/site.spec.js`

**Interfaces:**
- Produces: `npm test` runs the whole suite against a local static server on port 4173.

This task covers code that already exists, so the tests pass on first run. A test that has never failed proves nothing, so step 4 makes each one fail on purpose.

- [ ] **Step 1: Create `package.json`** and install (`npm install`), keeping the lockfile.

```json
{
  "name": "portfolio",
  "private": true,
  "scripts": { "test": "playwright test" },
  "devDependencies": { "@playwright/test": "^1.66.1" }
}
```

- [ ] **Step 2: Create `playwright.config.js`**

```js
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  use: { baseURL: 'http://localhost:4173', viewport: { width: 1280, height: 800 } },
  webServer: { command: 'python3 -m http.server 4173', port: 4173, stderr: 'ignore' },
});
```

- [ ] **Step 3: Create `tests/site.spec.js`** and run `npm test`. Expected: all pass, no warnings.

```js
const { test, expect } = require('@playwright/test');
const projects = require('../projects.json');

/* เว็บปลายทางจริงไม่เกี่ยวกับเทสต์นี้ ตอบแทนไว้เพื่อดูแค่ว่าไปถูกที่ */
test.beforeEach(async ({ page }) => {
  await page.route('https://**', r => r.fulfill({ contentType: 'text/html', body: 'ปลายทาง' }));
});

for (const p of projects) {
  test(`กดตลับ ${p.name} แล้วไปถูกที่`, async ({ page }) => {
    await page.goto('/');
    await page.locator(`.cart[data-id="${p.id}"]`).click();
    await expect(page).toHaveURL(p.url || `/#${p.id}`);
  });

  test(`หน้ารายละเอียด ${p.name} มีข้อมูลครบ`, async ({ page }) => {
    await page.goto('/');
    await page.locator(`.more[href="#${p.id}"]`).click();
    const d = page.locator('#detail');
    await expect(d.getByRole('heading', { level: 2, name: p.name, exact: true })).toBeVisible();
    for (const t of [...p.features, ...p.tools]) await expect(d.getByRole('listitem').filter({ hasText: t }).first()).toBeVisible();
    await expect(d.locator('figure')).toHaveCount(p.shots.length);
    await expect(d.getByRole('link', { name: 'เข้าเว็บ', exact: true })).toHaveCount(p.url ? 1 : 0);
    await expect(d.getByRole('link', { name: 'ดูโค้ดใน GitHub' })).toHaveCount(p.repo ? 1 : 0);
  });
}

test('ภาพทุกภาพใน projects.json เปิดได้', async ({ request }) => {
  for (const src of projects.flatMap(p => [p.cover, ...p.shots.map(s => s[0])]).filter(Boolean))
    expect((await request.get('/' + src)).status(), src).toBe(200);
});

test('กลับจากหน้ารายละเอียดมาที่ชั้น', async ({ page }) => {
  await page.goto('/#garage');
  await page.getByRole('link', { name: 'กลับไปที่ชั้น' }).first().click();
  await expect(page.locator('#home')).toBeVisible();
  await expect(page.locator('#detail')).toBeHidden();
});

test('เลือกตลับด้วยคีย์บอร์ด', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="body"]').press('Enter');
  await expect(page).toHaveURL('/#body');
});

test('ตลับลอยไปเสียบเครื่องก่อนเปลี่ยนหน้า', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="body"]').click();
  await expect(page.locator('.fly')).toBeVisible();
  expect(page.url()).not.toContain('#body');
});

test('ตั้งค่าลดการเคลื่อนไหวแล้วไม่ต้องรอ', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.cart[data-id="body"]').click();
  await expect(page.locator('#dt')).toBeVisible({ timeout: 300 });
  await expect(page.locator('.fly')).toHaveCount(0);
});

for (const width of [1600, 1280, 820, 375]) {
  test(`ไม่ล้นจอที่กว้าง ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.cart')).toHaveCount(projects.length);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
```

- [ ] **Step 4: Prove each kind of test can fail.** One at a time, make the temporary change, run the named test, record the failure message in the report, then `git checkout` the file:
  1. `app.js` cart(): change `p.url || '#' + p.id` to `'#' + p.id` → "กดตลับ AtmoSphere"
  2. `app.js` detail(): delete the `p.repo ?` line → "หน้ารายละเอียด AtmoSphere"
  3. rename `img/cover-body.png` → "ภาพทุกภาพ"
  4. `app.js` route(): make the else branch do nothing and `$('home').hidden = true` → "กลับจากหน้ารายละเอียด"
  5. `app.js` shelf click listener: return after `e.preventDefault()` → "เลือกตลับด้วยคีย์บอร์ด"
  6. `app.js`: set `calm = true` → "ตลับลอย"
  7. `app.js`: set `calm = false` → "ตั้งค่าลดการเคลื่อนไหว"
  8. `style.css` `.shelf`: delete `overflow-x:clip` → "ไม่ล้นจอ". If it still passes, find a one-line CSS change that does overflow and record it.

- [ ] **Step 5:** `git status` shows only the new files. Run `npm test`. Commit: `เพิ่มเทสต์ของพฤติกรรมที่ตกลงกันไว้`

### Task 2: Remove code the site does not need

**Files:**
- Modify: `app.js`, `style.css`, `README.md`, `tests/site.spec.js`

**Interfaces:**
- Consumes: `npm test` and `projects` / `beforeEach` in `tests/site.spec.js`.

- [ ] **Step 1: Save the "before" screenshots** outside the repo: full page of `/` and `/#garage` at 1600, 1280, 820 and 375 px wide, animations disabled.

- [ ] **Step 2 (RED): add these tests**, run them, and confirm each fails for the stated reason.

```js
/* งานสมมติสำหรับลองเพิ่มลง projects.json */
const extra = { id: 'new', name: 'งานใหม่', line: 'ทดสอบ', color: '#444444', about: 'ก', features: ['ข'], tools: ['ค'], shots: [['img/body-1.jpg', 'ง']] };
const withExtra = page => page.route('**/projects.json', r => r.fulfill({ json: [...projects, extra] }));

test('งานที่ไม่มีภาพปกใช้ภาพหน้าจอแรกเป็นปก', async ({ page }) => {
  await withExtra(page);
  await page.goto('/');
  await expect(page.locator('.cart[data-id="new"] img')).toHaveAttribute('src', 'img/body-1.jpg');
});

test('งานที่ไม่มีเว็บและไม่มีสถานะไม่ขึ้นป้าย', async ({ page }) => {
  await withExtra(page);
  await page.goto('/#new');
  await expect(page.locator('#dt')).toHaveText('งานใหม่');
  await expect(page.locator('#detail .tag')).toHaveCount(0);
});
```

  Expected: the first fails because the label is a `<canvas>`, the second because a "ยังไม่มีเว็บ" tag is drawn.

- [ ] **Step 3 (GREEN):** in `app.js`
  - `label` becomes one `<img>` with `src` = `p.cover || p.shots[0][0]`. Delete `fillCanvas` and its two calls.
  - in `detail`, draw the tag only when `p.status` exists.
  - in `style.css`, drop the `.body canvas` selector and add `object-fit:cover` to `.body img`.
  Run `npm test`: all pass.

- [ ] **Step 4 (REFACTOR, stay green):** run `npm test` after each.
  - The wall behind the cartridges is drawn by two mechanisms. Keep only the full-width `.stand::before` that the 1000px media query already uses, for all widths. Delete `.shelf::before`, the `--h` variable, `wall()` and its `resize` listener, and the `.stand` margin, padding and background that only existed to hide gaps.
  - Delete the unused `.cart.sel` selector.
  - Delete the `e.button` check: `click` only fires for the main button.
  - `shots` is always present (spec), so drop the `?.` on `p.shots` in `tv` and `detail`. Keep `shots[0]?.`, because it can be empty.

- [ ] **Step 5:** in `README.md` say that a project with no `cover` uses its first screenshot, that `cover` or a screenshot is required, that `shots` may be `[]`, and that tests run with `npm install` then `npm test`.

- [ ] **Step 6:** take the "after" screenshots and compare with "before". They must be pixel-identical. If not, fix the code, not the comparison. Report the result per width.

- [ ] **Step 7:** Commit: `ตัดโค้ดที่ไม่จำเป็นออก`
