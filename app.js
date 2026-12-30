/* อ่าน projects.json แล้ววาดชั้นตลับกับหน้ารายละเอียด
   เพิ่มผลงานใหม่: แก้ projects.json อย่างเดียว ไม่ต้องแตะไฟล์นี้ */
{
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
  let list = [], busy = false, scroll = 0;

  /* งานที่ไม่มีภาพปกพิกเซล จะย่อภาพหน้าจอแรกให้เป็นพิกเซลแทน */
  const label = p => p.cover
    ? `<img src="${esc(p.cover)}" alt="" width="48" height="36">`
    : `<canvas width="48" height="36" data-src="${esc(p.shots?.[0]?.[0] || '')}"></canvas>`;
  const fillCanvas = root => root.querySelectorAll('canvas[data-src]').forEach(c => {
    if (!c.dataset.src) return;
    const im = new Image();
    im.onload = () => c.getContext('2d').drawImage(im, 0, 0, im.width, im.width * .75, 0, 0, 48, 36);
    im.src = c.dataset.src;
  });

  const cart = p => `<li style="--c:${esc(p.color)}" class="${p.url ? '' : 'off'}">
    <div class="stand"><a class="cart" data-id="${esc(p.id)}" href="${esc(p.url || '#' + p.id)}"
      aria-label="${esc(p.url ? 'เข้าเว็บ ' + p.name : 'ดูรายละเอียด ' + p.name)}"><span class="body">${label(p)}</span></a></div>
    <div class="info"><span class="name">${esc(p.name)}</span>
      ${p.status ? `<span class="tag">${esc(p.status)}</span>` : ''}
      <p>${esc(p.line)}</p>
      <a class="more" href="#${esc(p.id)}" aria-label="รายละเอียด ${esc(p.name)}">รายละเอียด</a></div></li>`;

  /* ---------- ทีวี ---------- */
  const tv = p => {
    const src = p && (p.shots?.[0]?.[0] || p.cover);
    $('tvimg').hidden = $('tvcap').hidden = !p;
    $('tvtext').hidden = !!p;
    if (!p) return;
    if (src) $('tvimg').src = src;
    $('tvimg').className = p.shots?.length ? '' : 'cover';
    $('tvcap').textContent = p.name;
  };

  /* ---------- เสียบตลับ ---------- */
  const insert = (a, go) => {
    busy = true;
    const box = a.querySelector('.body'), from = box.getBoundingClientRect();
    let con = $('console'), r = con.getBoundingClientRect(), extra;
    if (r.top < 40 || r.bottom > innerHeight) {            /* เครื่องอยู่นอกจอ (มือถือ) ให้เลื่อนเครื่องขึ้นมาแทน */
      extra = con.cloneNode(true); extra.removeAttribute('id'); extra.className = 'console float';
      document.body.append(extra); con = extra;
      r = { left: innerWidth / 2 - 150, width: 300, top: innerHeight - 84 };
    }
    const f = document.createElement('div');
    f.className = 'fly';
    f.append(box.cloneNode(true));
    f.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;--c:${getComputedStyle(box).getPropertyValue('--c')}`;
    document.body.append(f);
    a.style.visibility = 'hidden';
    const k = 118 / from.width, h = from.height * k;
    const at = (y, s) => `translate(${r.left + r.width / 2 - from.left - from.width / 2}px,${y - from.top - from.height / 2}px) scale(${s})`;
    f.getBoundingClientRect();
    f.style.transform = at(r.top - h / 2 - 12, k);
    setTimeout(() => {                                     /* กดลงช่อง: ส่วนล่างหายเข้าเครื่อง */
      f.style.transition = 'transform .16s steps(3)';
      f.style.transform = at(r.top - h / 2 + 26, k);
    }, 460);
    setTimeout(() => con.classList.add('on'), 640);
    setTimeout(go, 860);
    setTimeout(() => { f.remove(); extra?.remove(); con.classList.remove('on'); a.style.visibility = ''; busy = false; }, 1500);
  };

  $('shelf').addEventListener('click', e => {
    const a = e.target.closest('.cart');
    if (!a || a.dataset.pass || e.ctrlKey || e.metaKey || e.shiftKey || e.button || calm) return;
    e.preventDefault();
    if (busy) return;
    tv(list.find(p => p.id === a.dataset.id));
    insert(a, () => { a.dataset.pass = 1; a.click(); delete a.dataset.pass; });
  });
  for (const t of ['pointerover', 'focusin']) $('shelf').addEventListener(t, e => {
    const a = e.target.closest('li')?.querySelector('.cart');
    if (a && !busy) tv(list.find(p => p.id === a.dataset.id));
  });
  $('shelf').addEventListener('pointerleave', () => busy || tv());

  /* ---------- หน้ารายละเอียด ---------- */
  const fig = ([src, cap]) => `<figure><img src="${esc(src)}" alt="${esc(cap)}" width="1200" height="750" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`;
  const detail = p => `
    <section class="hero" style="--c:${esc(p.color)}"><div class="wrap">
      <a class="back" href="#shelf-top">กลับไปที่ชั้น</a>
      <div><div class="big"><span class="body">${label(p)}</span></div>
      <div><h2 tabindex="-1" id="dt">${esc(p.name)}</h2><p>${esc(p.about)}</p>
        <div class="acts">
          ${p.url ? `<a class="btn" href="${esc(p.url)}">เข้าเว็บ</a>` : `<span class="tag">${esc(p.status || 'ยังไม่มีเว็บ')}</span>`}
          ${(p.links || []).map(([t, u]) => `<a class="btn alt" href="${esc(u)}">${esc(t)}</a>`).join('')}
          ${p.repo ? `<a class="btn alt" href="${esc(p.repo)}">ดูโค้ดใน GitHub</a>` : ''}
        </div></div></div>
    </div></section>
    <section class="wrap facts" style="--c:${esc(p.color)}">
      <div class="do"><h2>ทำอะไรได้บ้าง</h2><ul>${p.features.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
      <div class="with"><h2>ทำด้วยอะไร</h2><ul>${p.tools.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>
    </section>
    ${p.shots?.length ? `<section class="pics"><div class="wrap"><h2>ภาพหน้าจอ</h2>${fig(p.shots[0])}
      ${p.shots.length > 1 ? `<div class="two">${p.shots.slice(1).map(fig).join('')}</div>` : ''}</div></section>` : ''}
    <div class="end"><div class="wrap"><a class="back" href="#shelf-top">กลับไปที่ชั้น</a></div></div>`;

  const route = () => {
    const p = list.find(p => '#' + p.id === location.hash);
    const was = !$('detail').hidden;
    if (p && !was) scroll = scrollY;
    $('home').hidden = !!p; $('detail').hidden = !p;
    document.title = p ? `${p.name} – ฐปนนท์ เพ็ชรไทย` : 'ฐปนนท์ เพ็ชรไทย';
    if (p) { $('detail').innerHTML = detail(p); fillCanvas($('detail')); scrollTo(0, 0); $('dt').focus({ preventScroll: true }); }
    else { $('detail').innerHTML = ''; tv(); if (was) scrollTo(0, scroll); }
  };

  /* ความสูงผนังหลังตลับแถวบนสุด ให้สีผนังต่อกันเต็มจอ */
  const wall = () => { const s = document.querySelector('.stand'); if (s) document.querySelector('.shelf').style.setProperty('--h', s.offsetHeight + 'px'); };

  fetch('projects.json').then(r => r.json()).then(d => {
    list = d;
    $('shelf').innerHTML = list.map(cart).join('');
    fillCanvas($('shelf'));
    addEventListener('hashchange', route); addEventListener('resize', wall);
    route(); wall();
  }).catch(() => {
    $('shelf').innerHTML = '<li class="info" style="grid-column:1/-1"><p>โหลดรายการผลงานไม่ได้ ลองรีเฟรชหน้านี้อีกครั้ง</p></li>';
  });
}
