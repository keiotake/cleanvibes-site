const { chromium, devices } = require('playwright');
const fs = require('fs');
const url = 'https://www.sanwa-packing.co.jp/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch();
  fs.mkdirSync('shots', { recursive: true });
  const info = {};
  async function run(name, ctxOpt, step, maxSteps) {
    const ctx = await b.newContext({ ...ctxOpt, locale: 'ja-JP' });
    const p = await ctx.newPage();
    const reqs = [];
    p.on('request', r => { if (['script', 'stylesheet', 'font'].includes(r.resourceType())) reqs.push(r.resourceType() + ' ' + r.url()); });
    try { await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }); } catch (e) { info[name + '_err'] = String(e); }
    let i = 0;
    for (const w of [300, 900, 1300, 2000, 2500]) { await sleep(w); await p.screenshot({ path: `shots/${name}_t${i++}.jpg`, type: 'jpeg', quality: 72 }); }
    await p.mouse.move(ctxOpt.viewport ? ctxOpt.viewport.width / 2 : 200, 300);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let k = 1; k <= maxSteps; k++) {
      await p.mouse.wheel(0, step); await sleep(1300);
      await p.screenshot({ path: `shots/${name}_s${String(k).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 72 });
      const y = await p.evaluate(() => scrollY + innerHeight >= document.documentElement.scrollHeight - 5);
      if (y) break;
    }
    info[name] = await p.evaluate(() => {
      const cs = el => { if (!el) return null; const c = getComputedStyle(el); return { tag: el.tagName, cls: el.className && String(el.className).slice(0, 80), text: (el.innerText || '').trim().slice(0, 80), font: c.fontFamily, size: c.fontSize, weight: c.fontWeight, color: c.color, ls: c.letterSpacing, lh: c.lineHeight }; };
      const pick = sel => [...document.querySelectorAll(sel)].slice(0, 6).map(cs);
      const blocks = [...document.querySelectorAll('header, section, footer, main > div, body > div > div')].slice(0, 40).map(el => { const c = getComputedStyle(el); const r = el.getBoundingClientRect(); return { tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 80), bg: c.backgroundColor, bgimg: c.backgroundImage.slice(0, 80), color: c.color, h: Math.round(r.height), text: (el.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 140) }; });
      return { title: document.title, H: document.documentElement.scrollHeight, body: cs(document.body), h1: pick('h1'), h2: pick('h2'), h3: pick('h3'), p: pick('p'), nav: pick('header a, nav a'), blocks, fonts: [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight))] };
    });
    info[name + '_reqs'] = [...new Set(reqs)];
    await ctx.close();
  }
  await run('pc', { viewport: { width: 1440, height: 900 } }, 800, 24);
  await run('sp', { ...devices['iPhone 13'] }, 700, 22);
  fs.writeFileSync('shots/info.json', JSON.stringify(info, null, 1));
  await b.close();
})();
