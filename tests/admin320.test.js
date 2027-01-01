const { chromium } = require('playwright');
const ROOT = process.argv[2] || 'http://127.0.0.1:8920/admin/index.html';
const OUT = process.argv[3] || '/home/claude/t320/out';
require('fs').mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('실패:', m); } };
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
function hits(today, n) { const stats = []; for (let i = 0; i < 7; i++) stats.push({ day: kst(Date.now() - i * 86400e3), daily: i === 0 ? today : n }); return { hits: [{ path: '방문-하루', stats }, { path: '방문-새로', stats: stats.map(s => ({ ...s, daily: 1 })) }], more: false }; }
async function page(br, opt = {}) {
  const ctx = await br.newContext({ viewport: opt.vp || { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const st = { mode: {}, calls: {} };
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, async r => {
    const u = r.request().url(); const m = u.match(/^https:\/\/([a-z]+)-edu-app\.goatcounter\.com\/api\/v0\/([^?]+)/);
    if (!m) return r.fulfill({ status: 404, body: '' });
    const k = m[1], path = m[2]; st.calls[k] = (st.calls[k] || 0) + 1;
    const md = st.mode[k] || 'ok';
    const J = (s, j) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(j) });
    if (md === 'e500once') { st.mode[k] = 'ok'; return J(500, { error: 'x' }); }
    if (md === 'e500') return J(500, { error: 'x' });
    if (md === 'e404') return J(404, { error: 'x' });
    if (md === 'e429') return J(429, { error: 'x' });
    if (path === 'stats/toprefs') return J(200, { stats: [] });
    const n = { djdonggu: 2, djjunggu: 3, djseogu: 4, yuseong: 5, daedeok: 6 }[k] || 1;
    return J(200, hits(n, n));
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('airang.admin.vault', '{"v":1}'); } catch (e) {} });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  if (opt.clock) await pg.clock.install();
  await pg.goto(ROOT); await pg.waitForTimeout(300);
  const vk = await pg.evaluate(() => { try { return VAULT; } catch (e) { return null; } });
  await pg.evaluate(v => { if (v) localStorage.setItem(v, '{"v":1}'); SESS = 'test'; unlocked = true; RETRY_WAIT = 300; pcTab = 'dash'; }, vk);
  if (opt.scale) await pg.addStyleTag({ content: `html{font-size:${opt.scale}%!important} body{zoom:${opt.scale / 100}}` });
  return { ctx, pg, st, errs };
}
const load = async pg => { await pg.evaluate(async () => { await loadAll(); render(); }); await pg.waitForTimeout(200); };
const info = pg => pg.evaluate(() => { const S = CITIES.map(c => cityStats(c)); const t = document.body.innerText; return { today: S.reduce((a, s) => a + (s.today || 0), 0), lines: [...document.querySelectorAll('.lastok320')].map(e => e.innerText), err: (DATA.city.djdonggu || {}).err || '', stale: (DATA.city.djdonggu || {}).stale || '', status: (DATA.city.djdonggu || {}).status, retried: (DATA.city.djdonggu || {}).retried, got: (t.match(/읽은 구 \d\/5곳[^\n]*/) || [''])[0], box: (t.match(/통계를 못 읽은 도시[\s\S]{0,300}/) || [''])[0], zero: /오늘 방문한 사람\s*0\s*명/.test(t) }; });
(async () => {
  const br = await chromium.launch();
  // A 정상
  { const { ctx, pg, errs } = await page(br); await load(pg); const i = await info(pg);
    ok(i.today === 20, `A 정상 합계 20 (${i.today})`); ok(!i.lines.length && !i.box, 'A 정상인데 못 읽음 줄'); ok(!errs.length, 'A JS 오류 ' + errs); await ctx.close(); }
  // B 동구 500 한 번 → 재시도 성공
  { const { ctx, pg, st, errs } = await page(br); st.mode.djdonggu = 'e500once'; await load(pg); const i = await info(pg);
    ok(i.today === 20 && !i.err, `B 재시도 성공 합계 20 (${i.today}, ${i.err})`); ok(st.calls.djdonggu >= 3, 'B 동구 재시도 호출 ' + st.calls.djdonggu); ok(!i.box, 'B 못 읽음 상자 남음'); ok(!errs.length, 'B JS ' + errs); await ctx.close(); }
  // C 동구 계속 500, 직전 정상 있음(3시간 안 → 지난 숫자)
  { const { ctx, pg, st, errs } = await page(br); await load(pg); st.mode.djdonggu = 'e500'; await load(pg); const i = await info(pg);
    ok(i.today === 18, `C 합계는 읽은 4곳만 18 (${i.today})`); ok(i.lines.some(l => /대전 동구/.test(l) && /마지막 정상 \d\d:\d\d 기준/.test(l) && /오늘 2명/.test(l) && /합계에는 넣지 않았어요/.test(l) && /500/.test(l) && /자동 다시 읽기 1회도 실패/.test(l)), 'C 마지막 정상 줄 ' + JSON.stringify(i.lines)); ok(!i.zero, 'C 0명 표시'); ok(!errs.length, 'C JS ' + errs);
    await pg.screenshot({ path: OUT + '/C_pc.png', fullPage: false }); await ctx.close(); }
  // C2 3시간 넘은 뒤 실패 → 못 읽음 상자에 마지막 정상 값·오류 번호
  { const { ctx, pg, st, errs } = await page(br, { clock: true }); await load(pg); await pg.clock.fastForward(4 * 3600e3); st.mode.djdonggu = 'e500'; await load(pg); const i = await info(pg);
    ok(/500/.test(i.err) && i.status === 500 && i.retried === 1, `C2 오류 번호·재시도 기록 (${i.err}/${i.status}/${i.retried})`); ok(/마지막 정상 \d\d:\d\d/.test(i.box) && /최근 7일 \d+명/.test(i.box), 'C2 못 읽음 상자에 마지막 정상 ' + i.box.slice(0, 200)); ok(!errs.length, 'C2 JS ' + errs); await ctx.close(); }
  // D 404 (캐시 없음 = 처음부터 실패)
  { const { ctx, pg, st, errs } = await page(br); st.mode.djdonggu = 'e404'; await load(pg); const i = await info(pg);
    ok(i.status === 404 && /404/.test(i.box), 'D 404 표시 ' + i.box.slice(0, 160)); ok(/마지막 정상 값이 없어요/.test(i.box), 'D 캐시 없음 문구'); ok(i.today === 18, 'D 합계 18 ' + i.today); ok(!errs.length, 'D JS ' + errs); await ctx.close(); }
  // E 429 계속
  { const { ctx, pg, st, errs } = await page(br); st.mode.djdonggu = 'e429'; const t0 = Date.now(); await load(pg); const i = await info(pg);
    ok(/429/.test(i.err) && i.retried === 1, `E 429 기록 (${i.err}, ${i.retried}) ${Math.round((Date.now() - t0) / 1000)}초`); ok(!errs.length, 'E JS ' + errs); await ctx.close(); }
  // F 휴대폰 폭 + 글자 200%
  { const { ctx, pg, st, errs } = await page(br, { vp: { width: 390, height: 844 }, scale: 200 }); await load(pg); st.mode.djdonggu = 'e500'; await load(pg);
    const ov = await pg.evaluate(() => { const els = [...document.querySelectorAll('.lastok320, .vfix')]; return { n: els.length, over: els.filter(e => e.scrollWidth > e.clientWidth + 2).length, docOver: document.documentElement.scrollWidth - window.innerWidth }; });
    ok(ov.n >= 2 && ov.over === 0, 'F 줄 넘침 ' + JSON.stringify(ov)); await pg.locator('.vfix').first().scrollIntoViewIfNeeded().catch(() => {}); await pg.screenshot({ path: OUT + '/F_phone200.png' }); ok(!errs.length, 'F JS ' + errs); await ctx.close(); }
  await br.close(); console.log(`합계: 통과 ${pass} / 실패 ${fail}`); process.exit(fail ? 1 : 0);
})();
