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
    for (const [box, items] of [['.do', p.features], ['.with', p.tools]])
      for (const t of items) await expect(d.locator(box).getByText(t, { exact: true })).toBeVisible();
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

test('ทีวีแสดงผลงานที่ชี้อยู่ และกลับมาเลือกตลับเมื่อออกจากชั้น', async ({ page }) => {
  await page.goto('/');
  for (const id of ['atmosphere', 'medcare']) {
    const p = projects.find(p => p.id === id);
    await page.locator(`.cart[data-id="${id}"]`).hover();
    await expect(page.locator('#tvimg')).toHaveAttribute('src', p.shots[0]?.[0] || p.cover);
    await expect(page.locator('#tvcap')).toHaveText(p.name);
  }
  await page.locator('h1').hover();
  await expect(page.locator('#tvtext')).toBeVisible();
  await expect(page.locator('#tvtext')).toHaveText('เลือกตลับ');
  await expect(page.locator('#tvimg')).toBeHidden();
});

for (const p of projects.filter(p => p.links)) {
  test(`หน้ารายละเอียด ${p.name} มีลิงก์เสริมครบ`, async ({ page }) => {
    await page.goto(`/#${p.id}`);
    for (const [name, url] of p.links)
      await expect(page.locator('#detail').getByRole('link', { name, exact: true })).toHaveAttribute('href', url);
  });
}

test('กด Ctrl/Cmd ค้างแล้วคลิกตลับ เปิดแท็บใหม่โดยไม่มีอนิเมชัน', async ({ page, context }) => {
  await page.goto('/');
  const tab = context.waitForEvent('page');
  await page.locator('.cart[data-id="body"]').click({ modifiers: ['ControlOrMeta'] });
  expect(await page.locator('.fly').count()).toBe(0);   /* ต้องเช็กทันที ไม่รอให้ตลับหายไปเอง */
  await expect(await tab).toHaveURL('/#body');
  await expect(page).toHaveURL('/');
});

/* หน้าเว็บตัดส่วนที่ล้นทิ้ง (overflow-x:clip) scrollWidth อย่างเดียวจับไม่ได้ ต้องวัดกรอบของแต่ละชิ้นด้วย */
const outside = (page, selector, width) => page.locator(selector).evaluateAll((els, width) => els
  .map(e => ({ el: e.tagName + '.' + e.className, left: e.getBoundingClientRect().left, right: e.getBoundingClientRect().right }))
  .filter(r => r.left < -0.5 || r.right > width + 0.5), width);
const scrollWidth = page => page.evaluate(() => document.documentElement.scrollWidth);

for (const width of [1600, 1280, 820, 375]) {
  test(`ไม่ล้นจอที่กว้าง ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.locator('.cart')).toHaveCount(projects.length);
    expect(await scrollWidth(page)).toBeLessThanOrEqual(width);
    expect(await outside(page, '.cart, .info', width)).toEqual([]);
  });

  test(`หน้ารายละเอียดไม่ล้นจอที่กว้าง ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#garage');
    await expect(page.locator('#detail figure')).toHaveCount(projects.find(p => p.id === 'garage').shots.length);
    expect(await scrollWidth(page)).toBeLessThanOrEqual(width);
    expect(await outside(page, '#detail :is(h2, p, li, figure, figcaption, .btn, .tag, .back)', width)).toEqual([]);
  });
}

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

test('หน้ารายละเอียดขึ้นแล้วตลับที่ลอยอยู่ต้องหายไป', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="body"]').click();
  await expect(page.locator('#dt')).toBeVisible();
  expect(await page.locator('.fly').count()).toBe(0);   /* เช็กครั้งเดียว ไม่รอให้หายไปเอง */
});

test('กดรายละเอียดงานอื่นตอนตลับยังลอยอยู่ ต้องอยู่ที่งานนั้น', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="atmosphere"]').click();
  await page.locator('.more[href="#garage"]').click();
  await page.waitForTimeout(1200);                      /* ให้เลยจังหวะเข้าเว็บของตลับ (860ms) */
  await expect(page).toHaveURL('/#garage');
  await expect(page.locator('#dt')).toHaveText('Torque Garage');
});

test('id ที่เป็นภาษาไทยหรือมีช่องว่างเปิดหน้ารายละเอียดได้', async ({ page }) => {
  await page.route('**/projects.json', r => r.fulfill({ json: [...projects, { ...extra, id: 'งาน ใหม่' }] }));
  await page.goto('/');
  await page.locator('.more[href="#งาน ใหม่"]').click();
  await expect(page.locator('#dt')).toHaveText('งานใหม่');
});

const loadFailed = 'โหลดรายการผลงานไม่ได้ ลองรีเฟรชหน้านี้อีกครั้ง';

test('projects.json พังแล้วขึ้นข้อความ และบันทึกข้อผิดพลาดไว้ในคอนโซล', async ({ page }) => {
  const errors = [];
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.route('**/projects.json', r => r.fulfill({ contentType: 'application/json', body: '[{' }));
  await page.goto('/');
  await expect(page.getByText(loadFailed)).toBeVisible();
  expect(errors.join('\n')).toContain('SyntaxError');
});

test('ข้อมูลงานไม่ครบ เปิดลิงก์ตรงแล้วขึ้นข้อความ ไม่ใช่หน้าว่าง', async ({ page }) => {
  await page.route('**/projects.json', r => r.fulfill({ json: [...projects, { ...extra, features: undefined }] }));
  await page.goto('/#new');
  await expect(page.getByText(loadFailed)).toBeVisible();
});

test('กลับมาที่ชั้นแล้วโฟกัสอยู่ที่ "รายละเอียด" ของงานที่เปิด โดยตำแหน่งจอเดิมและทีวีไม่ค้าง', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });   /* จอเล็ก ชั้นต้องเลื่อน จะได้เช็กตำแหน่งจอ */
  await page.goto('/');
  const more = page.locator('.more[href="#garage"]');
  await more.focus();                                        /* ใช้คีย์บอร์ดล้วน เมาส์ที่ค้างบนชั้นจะสั่งทีวีเอง */
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(0);
  await more.press('Enter');
  await page.getByRole('link', { name: 'กลับไปที่ชั้น' }).first().press('Enter');
  await expect(more).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await expect(page.locator('#tvtext')).toHaveText('เลือกตลับ');
  await expect(page.locator('#tvtext')).toBeVisible();
  await expect(page.locator('#tvimg')).toBeHidden();
});

test('เกิน 7 งานบนจอกว้าง ข้อความแถวแรกไม่ชนผนังแถวที่สอง', async ({ page }) => {
  await withExtra(page);
  await page.goto('/');
  await expect(page.locator('.cart')).toHaveCount(projects.length + 1);
  const gap = await page.locator('#shelf > li').evaluateAll(lis => {
    const bottom = Math.max(...lis.slice(0, 7).flatMap(li => [...li.querySelectorAll('.info > *')].map(e => e.getBoundingClientRect().bottom)));
    return lis[7].querySelector('.stand').getBoundingClientRect().top - bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(24);
});
