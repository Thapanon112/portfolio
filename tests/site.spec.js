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
  await page.locator('.cart[data-id="medcare"]').press('Enter');
  await expect(page).toHaveURL('/#medcare');
});

test('ตลับลอยไปเสียบเครื่องก่อนเปลี่ยนหน้า', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="medcare"]').click();
  await expect(page.locator('.fly')).toBeVisible();
  expect(page.url()).not.toContain('#medcare');
});

test('ตั้งค่าลดการเคลื่อนไหวแล้วไม่ต้องรอ', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.cart[data-id="medcare"]').click();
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
  await page.locator('.cart[data-id="medcare"]').click({ modifiers: ['ControlOrMeta'] });
  expect(await page.locator('.fly').count()).toBe(0);   /* ต้องเช็กทันที ไม่รอให้ตลับหายไปเอง */
  await expect(await tab).toHaveURL('/#medcare');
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
  await page.locator('.cart[data-id="medcare"]').click();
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

test('ข้อมูลงานผิดรูปแบบ เปิดลิงก์ตรงแล้วขึ้นข้อความ ไม่ใช่หน้าว่าง', async ({ page }) => {
  await page.route('**/projects.json', r => r.fulfill({ json: [...projects, { ...extra, features: 'ลืมวงเล็บเหลี่ยม' }] }));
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

test('ตลับเรียงเต็มความกว้างชั้นบนจอกว้าง', async ({ page }) => {
  await page.goto('/');
  const [shelf, last] = await page.evaluate(() => ['#shelf', '#shelf > li:last-child'].map(q => document.querySelector(q).getBoundingClientRect().right));
  expect(Math.abs(shelf - last)).toBeLessThan(1);
});

test('เกิน 7 งานบนจอกว้าง ข้อความแถวแรกไม่ชนผนังแถวที่สอง', async ({ page }) => {
  const jobs = Array.from({ length: 8 }, (_, i) => ({ ...extra, id: `new-${i}` }));
  await page.route('**/projects.json', r => r.fulfill({ json: jobs }));
  await page.goto('/');
  await expect(page.locator('.cart')).toHaveCount(8);
  const gap = await page.locator('#shelf > li').evaluateAll(lis => {
    const bottom = Math.max(...lis.slice(0, 7).flatMap(li => [...li.querySelectorAll('.info > *')].map(e => e.getBoundingClientRect().bottom)));
    return lis[7].querySelector('.stand').getBoundingClientRect().top - bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(24);
});

/* ---------- บั๊กจากการไล่ตรวจทั้งเว็บ ---------- */
const withJobs = (page, jobs) => page.route('**/projects.json', r => r.fulfill({ json: jobs }));
const errorsOf = page => { const e = []; page.on('pageerror', x => e.push(x.message)); return e; };
const contrast = (a, b) => {
  const lum = c => c.match(/\d+/g).slice(0, 3).map(v => v / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
    .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + .05) / (lo + .05);
};

for (const key of ['line', 'about', 'features', 'tools', 'shots']) {
  test(`งานที่ลืมใส่ ${key} ยังเปิดหน้ารายละเอียดได้`, async ({ page }) => {
    const errors = errorsOf(page);
    const { [key]: _, ...job } = { ...extra, cover: 'img/cover-body.png' };
    await withJobs(page, [...projects, job]);
    await page.goto('/');
    await page.locator('.cart[data-id="new"]').hover();
    await expect(page.locator('body')).not.toContainText('undefined');
    await page.locator('.more[href="#new"]').click();
    await expect(page.locator('#dt')).toHaveText('งานใหม่');
    await expect(page.locator('body')).not.toContainText('undefined');
    expect(errors).toEqual([]);
  });
}

for (const [why, job] of [
  ['ไม่มี id', { ...extra, id: '' }],
  ['ไม่มี name', { ...extra, name: undefined }],
  ['id ซ้ำ', { ...extra, id: 'garage' }],
  ['ไม่มีทั้ง cover และภาพหน้าจอ', { ...extra, shots: [] }],
]) {
  test(`งานที่ ${why} ถูกข้าม งานอื่นยังใช้ได้ และคอนโซลบอกเหตุผล`, async ({ page }) => {
    const logs = [];
    page.on('console', m => m.type() === 'error' && logs.push(m.text()));
    await withJobs(page, [...projects, job]);
    await page.goto('/');
    await expect(page.locator('.cart')).toHaveCount(projects.length);
    expect(logs.join()).toContain(`งานที่ ${projects.length + 1}`);
    expect(logs.join()).toContain(why);
  });
}

test('ปิด JavaScript แล้วอ่านข้อความแจ้งออก', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(baseURL);
  const [ink, ground] = await page.locator('noscript p').evaluate(e => [getComputedStyle(e).color, getComputedStyle(document.body).backgroundColor]);
  expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
});

test('กด Alt ค้างแล้วคลิกตลับ อนิเมชันไม่เล่น', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="medcare"]').click({ modifiers: ['Alt'] });
  expect(await page.locator('.fly').count()).toBe(0);
});

test('รีเฟรชหน้ารายละเอียดแล้วกลับ ยังเห็นงานที่เพิ่งเปิด', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/#scopus');
  await page.locator('.back').first().click();
  await expect(page.locator('.more[href="#scopus"]')).toBeInViewport();
});

test('กดตลับ เปิดงานอื่น แล้วกลับทันที ต้องไม่เด้งไปเว็บแรก', async ({ page }) => {
  await page.goto('/');
  await page.locator('.cart[data-id="atmosphere"]').click();
  await page.locator('.more[href="#garage"]').click();
  await page.locator('.back').first().click();
  await expect(page.locator('#home')).toBeVisible();
  await page.waitForTimeout(1000);   /* นานกว่าอนิเมชัน 0.86 วินาที */
  expect(new URL(page.url()).hostname).toBe('localhost');
});

test('ชื่องานคำเดียวยาว ๆ ไม่ล้นจอมือถือ', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await withJobs(page, [...projects, { ...extra, name: 'RestaurantReservation' }]);
  const right = sel => page.locator(sel).evaluate(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; });
  await page.goto('/');
  expect(await right('li:last-child .name')).toBeLessThanOrEqual(375);
  await page.goto('/#new');
  expect(await right('#dt')).toBeLessThanOrEqual(375);
});

test('ปุ่มตอนชี้อ่านออกตามเกณฑ์', async ({ page }) => {
  await page.goto('/');
  await page.locator('.who .btn').hover();
  const [ink, ground] = await page.locator('.who .btn').evaluate(e => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
  expect(contrast(ink, ground)).toBeGreaterThanOrEqual(4.5);
});

test('ข้อมูลงานผิดรูปแบบ กดจากชั้นแล้วยังอยู่ที่ชั้น ไม่ใช่หน้าว่าง', async ({ page }) => {
  await withJobs(page, [...projects, { ...extra, features: 'ลืมวงเล็บเหลี่ยม' }]);
  await page.goto('/');
  await page.locator('.more[href="#new"]').click();
  await expect(page).toHaveURL('/#new');
  await expect(page.locator('#home')).toBeVisible();
});

test('ใช้คีย์บอร์ดขณะเมาส์วางนิ่ง ทีวีโชว์งานที่โฟกัส ไม่ใช่งานที่เลื่อนมาใต้เมาส์', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/');
  await page.mouse.move(5, 5);
  await page.locator('.more[href="#garage"]').focus();
  await page.waitForTimeout(400);   /* รอสัญญาณชี้ที่เบราว์เซอร์ส่งเองหลังจอเลื่อน */
  await expect(page.locator('#tvcap')).toHaveText('Torque Garage');
});
