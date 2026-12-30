// 313 시험: '오늘 확인할 문제' 칸 — 가상 사례 6개 × 화면 폭·글자 크기, 키·개인정보 표시 0
const { chromium } = require("/opt/npm-tools/node_modules/playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = process.argv[2], OUT = process.argv[3]; fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(ROOT, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".webp") ? "image/webp" : "application/octet-stream" }); r.end(b); }); }).listen(8913);
let pass = 0, fail = 0; const known = new Set(); const ok = (c, m) => { if (c) { pass++; if (process.env.LOGPASS) console.log("통과 |", m); } else { fail++; console.log("실패 |", m); } };
(async () => {
  const br = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const cases = {
    ok:      { has: [], none: true },
    fail1:   { has: ["문제 자동 작업 실패", "문제 자료 수집 멈춤: 대전 동구"], bad: 2 },
    key:     { has: ["통계 키 확인 필요"], bad: 1 },
    hold3:   { has: ["문제 재검증 기한 지남 1건", "주의 대표 승인 대기(재검증) 1건", "주의 원문 미확인 공개 보류 3파일", "주의 공식 자료가 바뀐 기록 2건"], bad: 1 },
    inq2:    { has: [], none: true, na: "새 문의" },
    allfail: { has: ["자동 작업 실패 4건", "자료 수집 멈춤", "감시가 찾은 장애 1건", "방문 통계를 못 읽음", "자동 검사 실패·만료", "감시 집계가 20시간 멈춤"], bad: 5 },
    /* v02(피트 보완 1·2) */
    norun:   { has: ["감시가 확인한 자동 작업 실패 1건(작업 기록을 못 읽어 감시 기준)"], bad: 1, src: "작업 기록: 자료 없음" },
    oldfail: { has: ["감시가 확인한 자동 작업 실패 1건(최근 작업 목록에 없거나 아직 반영 안 됨)"], bad: 1 },
    dupfail: { has: ["문제 자동 작업 실패 1건: 매일 수집"], not: ["감시가 확인한 자동 작업 실패"], bad: 1 },
    partial: { has: ["주의 일부만 확인함: 검문 결과, 재검증 대기"], bad: 0, src: "못 읽음: 대전 서구" },
    monpart: { has: ["감시 집계 일부 실패 1건", "일부만 확인함: 감시 집계"], bad: 0 },
    loading: { has: [], unk: true, src: "작업 기록: 확인 중" },
    /* v03(피트 v02 보완): 다시 읽기 실패·오래 성공 없음 → 이전 자료가 있어도 초록 금지 */
    refail:  { has: ["갱신 지연 다시 읽기 실패·지연 — 이전 자료로 보여 줌: 감시 집계", "검문 결과"], bad: 0, src: "감시 집계: 갱신 지연" },
    stale:   { has: ["갱신 지연 다시 읽기 실패·지연 — 이전 자료로 보여 줌: 작업 기록"], bad: 0, src: "마지막 성공 25분 전" },
  };
  for (const [cs, ex] of Object.entries(cases)) for (const [w, z] of [[390, 1], [390, 2], [390, 3], [820, 1.3], [1280, 1]]) {
    const ctx = await br.newContext({ viewport: { width: Math.round(w / z), height: Math.round(900 / z) }, deviceScaleFactor: 2 });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());   // 바깥 요청 차단(가상 자료만)
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message));
    await pg.goto(`http://127.0.0.1:8913/admin/index.html?demo=1&case=${cs}`); await pg.waitForSelector("#iss313", { timeout: 8000 });
    const r = await pg.evaluate(() => { const b = document.getElementById("iss313"), vw = document.documentElement.clientWidth;
      const rows = [...b.querySelectorAll(".iss-row")].map(x => ({ t: x.innerText.replace(/\s+/g, " ").trim(), cls: x.className, r: x.getBoundingClientRect().right, sw: x.scrollWidth, cw: x.clientWidth }));
      return { vw, sw: document.documentElement.scrollWidth, top: b.getBoundingClientRect().top, first: (document.querySelector(".pmain .pcard, .mmain .pcard") || {}).id, rows, ok: !!b.querySelector(".iss-ok"), unk: !!b.querySelector(".iss-unk"), text: b.innerText, br: b.getBoundingClientRect().right, all: document.body.innerText }; });
    const tag = `${cs} ${w}px·${z * 100}%`;
    ok(r.first === "iss313", `${tag}: 첫 칸이 '오늘 확인할 문제'가 아님`);
    ok(r.br <= r.vw + 1, `${tag}: 문제 칸 가로 넘침 (${r.br}/${r.vw})`); if (r.sw > r.vw + 1) known.add(`${w}px·${z * 100}%: 페이지 전체 ${r.sw}/${r.vw}(운영판과 같음)`);
    ok(r.rows.every(x => x.r <= r.vw + 1 && x.sw <= x.cw + 1), `${tag}: 줄 넘침`);
    if (ex.none) ok(r.ok && r.rows.length === 0, `${tag}: 정상인데 문제 줄이 보임 — ok=${r.ok} unk=${r.unk} rows=${r.rows.map(x => x.t).join(" | ")} text=${r.text.replace(/\n/g, " / ").slice(0, 300)}`);
    else if (ex.unk) { ok(!r.ok && r.unk && r.rows.length === 0, `${tag}: 다 읽지 못했는데 초록 '문제 없음'`); }
    else { ok(!r.ok, `${tag}: 문제가 있는데 '없음' 표시`); ex.has.forEach(h => ok(r.rows.some(x => x.t.includes(h)), `${tag}: '${h}' 줄 없음 — ${r.rows.map(x => x.t).join(" | ")}`));
      ok(r.rows.filter(x => /\bbad\b/.test(x.cls)).length === ex.bad, `${tag}: 문제(빨강) 수 ${r.rows.filter(x => /\bbad\b/.test(x.cls)).length} ≠ ${ex.bad}`);
      (ex.not || []).forEach(h => ok(!r.rows.some(x => x.t.includes(h)), `${tag}: '${h}' 줄이 겹쳐 보임`));
      const lv = r.rows.map(x => /\bbad\b/.test(x.cls) ? 0 : 1); ok(lv.every((v, i) => !i || v >= lv[i - 1]), `${tag}: 문제가 주의보다 위에 있지 않음`); }
    ok(/자료 없음: .*새 문의/.test(r.text), `${tag}: 문의 '자료 없음' 줄 없음`);
    if (ex.src) ok(r.text.includes(ex.src), `${tag}: 확인 상태 '${ex.src}' 없음`);
    if (!ex.none && !ex.unk) ok(!r.ok, `${tag}: 문제·미확인인데 초록 '문제 없음'`);
    ok(!/\b0\d{1,2}-\d{3,4}-\d{4}\b|@[a-z0-9-]+\.[a-z]|token|apikey|Bearer/i.test(r.text), `${tag}: 키·전화·메일 모양이 문제 칸에 보임`);
    ok(!/[A-Za-z0-9]{32,}/.test(r.all), `${tag}: 화면에 긴 키 모양 글자`);
    ok(errs.length === 0, `${tag}: JS 오류 ${errs.join(" / ")}`);
    if (z === 1 || (w === 390 && z === 3)) await pg.screenshot({ path: `${OUT}/313_${cs}_${w}_${z * 100}.png`, fullPage: false });
    if (!ex.none && !ex.unk && w === 390 && z === 1) { const go = await pg.evaluate(() => { const b = document.querySelector(".iss-row"); const to = /pcGo\('\w+','/.test(b.getAttribute("onclick")); b.click(); return to ? "칸 이동" : (document.querySelector(".mh1, .ptop h1") || {}).innerText; }); ok(go && !/전체 운영 대시보드|대시보드$/.test(go) || cs === "key", `${tag}: 누르면 해당 칸으로 이동 안 함 (${go})`); }
    await ctx.close();
  }
  /* v02 피트 3: 문제 줄마다 눌러 이동 → 해당 제목이 화면 안에 보이는지 (휴대폰 390·PC 1280) */
  const TITLE = { deploy: "배포·수집 기록", data: "공식 자료 수집 현황", ops: "수집 오류·변경 감지", traffic: "방문 통계·운영 보고서", hold: "공개 보류·제외", verify: "원문 검증·공개 승인", dash: "전체 운영 대시보드" };
  for (const cs of Object.keys(cases)) for (const w of [390, 1280]) {
    const ctx = await br.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 }); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:8913/admin/index.html?demo=1&case=${cs}`); await pg.waitForSelector("#iss313");
    const n = await pg.$$eval("#iss313 .iss-row", x => x.length);
    for (let i = 0; i < n; i++) {
      await pg.evaluate(() => { try { sessionStorage.clear(); } catch (e) {} });
      await pg.goto(`http://127.0.0.1:8913/admin/index.html?demo=1&case=${cs}`); await pg.waitForSelector("#iss313");
      const info = await pg.evaluate(i => { const b = document.querySelectorAll("#iss313 .iss-row")[i], oc = b.getAttribute("onclick"), m = oc.match(/pcGo\('(\w+)'(?:,'([\w-]+)')?\)/); b.click();
        const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight && r.bottom > 0; };
        const h1 = (document.querySelector(".mh1, .ptop h1") || {}).innerText || "";
        return { t: b.innerText.replace(/\s+/g, " ").slice(0, 40), tab: m[1], to: m[2], h1, h1vis: vis(document.querySelector(".mh1, .ptop h1")), tovis: m[2] ? vis(document.getElementById(m[2])) : null, toTitle: m[2] ? (document.getElementById(m[2]) || {}).innerText : "" }; }, i);
      const tag = `이동 ${cs} ${w}px #${i} (${info.t})`;
      if (info.to) ok(info.tovis, `${tag}: '${info.to}' 칸이 화면에 안 보임`);
      else { ok(info.h1.includes(TITLE[info.tab] || "§") || (w < 1100 && info.h1vis), `${tag}: 제목 '${info.h1}' ≠ ${TITLE[info.tab]}`); ok(info.h1vis, `${tag}: 제목이 화면 밖`); }
      if (info.to === "sec-visit") ok(/방문 통계/.test(info.toTitle), `${tag}: 방문 통계 칸이 아님`);
    }
    await ctx.close();
  }
  /* v03 피트 v02: 실제 읽기 함수로 정상→다시 읽기 실패→회복, 열어 둔 화면 10분 경과(시계 조작), 숨김·잠금 중 멈춤 */
  { const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); let mode = "ok", calls = 0; const T0 = Date.now();
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => { const u = r.request().url(); calls++; const J = j => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
      if (mode === "fail") return r.fulfill({ status: 503, body: "" });
      if (/api\.github\.com\/repos\/[^/]+\/[^/?]+$/.test(u)) return J({ default_branch: "main" });
      if (/actions\/runs/.test(u)) return J({ workflow_runs: [{ name: "daily", display_title: "", status: "completed", conclusion: "success", created_at: new Date(T0).toISOString(), html_url: "https://github.com/x/y/actions/runs/1" }] });
      if (/ops\/monitor\.json/.test(u)) return J({ checked_at_utc: new Date(T0).toISOString(), incidents: [] });
      if (/_status\.json/.test(u)) return J({ files: { "a.json": { label: "가상", published: true, auto_check: "통과" } } });
      if (/_reverify\.json|approvals\//.test(u)) return J({ pending: [] });
      if (/ops\/changes\//.test(u)) return J({ runs: [] });
      return r.fulfill({ status: 404, body: "" }); });
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message));
    await pg.clock.install({ time: T0 }); await pg.goto("http://127.0.0.1:8913/admin/index.html?demo=1&case=ok"); await pg.waitForSelector("#iss313");
    const idle = async () => { for (let i = 0; i < 100; i++) { if (!(await pg.evaluate(() => Object.values(SRC).some(v => v.busy)))) return true; await new Promise(z => setTimeout(z, 100)); } return false; };
    /* 가짜 시계는 10초씩 — 실제 응답이 올 때까지 기다린 뒤 다음으로(미응답 모드는 기다리지 않음) */
    const adv = async ms => { for (let t = 0; t < ms; t += 10e3) { await pg.clock.runFor(Math.min(10e3, ms - t)); if (mode !== "hang") for (let i = 0; i < 40 && await pg.evaluate(() => Object.values(SRC).some(v => v.busy)); i++) await new Promise(z => setTimeout(z, 100)); } };
    const look = () => pg.evaluate(() => { const r = issuesFrom(liveSrc()); ISS_CASE = null; const h = issuePanel();
      return { allOk: r.allOk, st: Object.fromEntries(r.st.map(x => [x.name, x.s])), rows: r.items.map(x => x.lv + " " + x.t), green: h.includes("iss-ok"), ok: Object.fromEntries(Object.entries(SRC).map(([k, v]) => [k, v.ok])), monKept: !!(MON && !MON.none), runsKept: Array.isArray(RUNS) }; });
    const five = ["작업 기록", "감시 집계", "검문 결과", "재검증 대기", "변경 감지"];
    await pg.evaluate(() => { ISS_TEST = true; MON = null; GATES = null; RV = null; CHG = null; RUNS = null; RUNS_FROM = ""; });
    const c1 = await pg.evaluate(() => [issTick(true), issTick(true)]); ok(c1[0] === 5 && c1[1] === 0, `시계: 처음 5곳 읽기·겹쳐 부르지 않음 (${c1})`); ok(await idle(), "시계: 처음 읽기가 끝나지 않음");
    let s1 = await look(); ok(s1.allOk && s1.green && five.every(n => s1.st[n] === "확인됨"), `시계 ① 정상: 초록 아님 ${JSON.stringify(s1.st)} ${s1.rows.join(" | ")}`);
    mode = "fail"; let n0 = calls; await adv(10 * 60e3 + 31e3); ok(calls > n0, "시계 ② 다시 그리지 않아도 10분 뒤 다시 읽어야 함"); ok(await idle(), "시계 ②: 끝나지 않음");
    let s2 = await look(); ok(!s2.allOk && !s2.green, "시계 ② 다시 읽기 실패인데 초록 '문제 없음'"); ok(five.every(n => s2.st[n] === "갱신 지연"), `시계 ② 갱신 지연 아님 ${JSON.stringify(s2.st)}`);
    ok(s2.monKept && s2.runsKept, "시계 ② 이전 자료를 참고로 남기지 않음"); ok(Object.keys(s1.ok).every(k => s2.ok[k] === s1.ok[k]), "시계 ② 실패했는데 마지막 성공 시각이 바뀜");
    ok(s2.rows.some(x => x.startsWith("갱신 지연 다시 읽기 실패·지연")), `시계 ② 갱신 지연 줄 없음 ${s2.rows.join(" | ")}`);
    mode = "ok"; n0 = calls; await adv(10 * 60e3 + 31e3); ok(calls > n0 && await idle(), "시계 ③ 회복 다시 읽기 안 함");
    let s3 = await look(); ok(s3.allOk && s3.green && Object.keys(s1.ok).every(k => s3.ok[k] > s1.ok[k]), `시계 ③ 회복했는데 초록 아님 ${JSON.stringify(s3.st)}`);
    await pg.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, get: () => true })); n0 = calls; await adv(16 * 60e3);
    ok(calls === n0, "시계 ④ 화면 숨김 중에 읽음"); let s4 = await look(); ok(!s4.allOk && !s4.green && s4.st["감시 집계"] === "갱신 지연", `시계 ④ 16분 성공 없음인데 갱신 지연 아님 ${JSON.stringify(s4.st)}`);
    await pg.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); }); ok(calls > n0 && await idle(), "시계 ⑤ 다시 보이면 바로 읽어야 함");
    let s5 = await look(); ok(s5.allOk && s5.green, "시계 ⑤ 다시 보인 뒤 회복 안 됨");
    await pg.evaluate(() => { unlocked = false; }); n0 = calls; await adv(11 * 60e3); ok(calls === n0, "시계 ⑥ 잠긴 상태에서 읽음(잠금 유지)");
    ok(errs.length === 0, `시계: JS 오류 ${errs.join(" / ")}`); await ctx.close(); }
  /* v04 피트 v03: 이미 그려진 실제 화면(DOM)만 검사 — issuePanel 다시 부르지 않음. 정상 → 미응답 → 15분 경과 → 시간 초과 실패 → 회복 */
  for (const long of [true, false]) { const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); let mode = "ok", calls = 0; const T0 = Date.now();
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => { const u = r.request().url(); calls++; const J = j => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
      if (mode === "hang") return;   /* 응답을 끝내지 않음 */
      if (/api\.github\.com\/repos\/[^/]+\/[^/?]+$/.test(u)) return J({ default_branch: "main" });
      if (/actions\/runs/.test(u)) return J({ workflow_runs: [{ name: "daily", display_title: "", status: "completed", conclusion: "success", created_at: new Date(T0).toISOString(), html_url: "https://github.com/x/y/actions/runs/1" }] });
      if (/ops\/monitor\.json/.test(u)) return J({ checked_at_utc: new Date(T0).toISOString(), incidents: [] });
      if (/_status\.json/.test(u)) return J({ files: { "a.json": { label: "가상", published: true, auto_check: "통과" } } });
      if (/_reverify\.json|approvals\//.test(u)) return J({ pending: [] });
      if (/ops\/changes\//.test(u)) return J({ runs: [] });
      return r.fulfill({ status: 404, body: "" }); });
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message));
    await pg.clock.install({ time: T0 }); await pg.goto("http://127.0.0.1:8913/admin/index.html?demo=1&case=ok"); await pg.waitForSelector("#iss313");
    const idle = async () => { for (let i = 0; i < 100; i++) { if (!(await pg.evaluate(() => Object.values(SRC).some(v => v.busy)))) return true; await new Promise(z => setTimeout(z, 100)); } return false; };
    /* 가짜 시계는 10초씩 — 실제 응답이 올 때까지 기다린 뒤 다음으로(미응답 모드는 기다리지 않음) */
    const adv = async ms => { for (let t = 0; t < ms; t += 10e3) { await pg.clock.runFor(Math.min(10e3, ms - t)); if (mode !== "hang") for (let i = 0; i < 40 && await pg.evaluate(() => Object.values(SRC).some(v => v.busy)); i++) await new Promise(z => setTimeout(z, 100)); } };
    const dom = () => pg.evaluate(() => { const b = document.getElementById("iss313"); return { green: !!b.querySelector(".iss-ok"), unk: !!b.querySelector(".iss-unk"), rows: [...b.querySelectorAll(".iss-row")].map(x => x.innerText.replace(/\s+/g, " ").trim()), src: b.querySelector(".iss-src").innerText, busy: Object.values(SRC).filter(v => v.busy).length, renders: window.__R }; });
    const tag = `화면 ${long ? "미응답 6분 제한" : "기본 20초 제한"}`;
    await pg.evaluate(long => { ISS_TEST = true; ISS_CASE = null; MON = null; GATES = null; RV = null; CHG = null; RUNS = null; RUNS_FROM = ""; if (long) ISS_TIMEOUT = 6 * 60e3; window.__R = 0; window.__F = {}; const d0 = srcDone; srcDone = function (k, f) { if (f) window.__F[k] = f; return d0.apply(this, arguments); }; const r0 = render; render = function () { window.__R++; return r0.apply(this, arguments); }; }, long);
    await pg.evaluate(() => issTick(true, true)); ok(await idle(), `${tag}: 처음 읽기 안 끝남`); await pg.evaluate(() => render());
    let d = await dom(); ok(d.green && !d.unk, `${tag} ① 정상인데 화면 초록 아님 ${d.rows.join(" | ")}`);
    mode = "hang"; await pg.evaluate(() => { window.__R = 0; });
    if (long) {
      await adv(10 * 60e3 + 31e3); d = await dom(); ok(d.busy === 5 && d.renders === 0, `${tag} ② 미응답 5곳·전체 다시 그리기 0 (busy ${d.busy}, 그리기 ${d.renders})`);
      ok(!d.green && d.unk && /확인 중/.test(d.src), `${tag} ② 다시 읽는 중인데 화면에 초록 남음 — ${d.src.replace(/\n/g, " / ")}`);
      await adv(5 * 60e3); d = await dom(); ok(d.busy === 5 && d.renders === 0, `${tag} ③ 15분 경과: 아직 미응답이어야 함 (busy ${d.busy})`);
      ok(!d.green && d.rows.some(x => x.startsWith("갱신 지연 다시 읽기 실패·지연")) && /갱신 지연/.test(d.src), `${tag} ③ 15분 넘게 성공 없는데 화면에 갱신 지연 없음/초록 — ${d.rows.join(" | ")}`);
      await adv(7 * 60e3); const F = await pg.evaluate(() => window.__F); d = await dom();
      ok(["runs", "mon", "gates", "rv", "chg"].every(k => F[k]), `${tag} ④ 제한 시간 지나 5곳 모두 실패로 기록돼야 함 ${JSON.stringify(F)}`); ok(!d.green && d.rows.some(x => x.startsWith("갱신 지연")), `${tag} ④ 시간 초과 뒤 화면 초록`);
    } else {
      await adv(10 * 60e3 + 31e3); await adv(90e3); d = await dom(); ok(d.busy === 0, `${tag} ② 20초 제한(한 번 시도 최대 60초)인데 busy 안 풀림 (${d.busy})`);
      ok(!d.green && d.rows.some(x => x.startsWith("갱신 지연 다시 읽기 실패·지연")) && /다시 읽기 실패/.test(d.src), `${tag} ② 시간 초과 실패가 화면에 안 보임 — ${d.rows.join(" | ")}`);
      await adv(5 * 60e3); d = await dom(); ok(!d.green && /갱신 지연/.test(d.src), `${tag} ③ 15분 경과 화면 초록`);
    }
    mode = "ok"; await adv(long ? 15 * 60e3 : 10 * 60e3 + 31e3); ok(await idle(), `${tag} ⑤ 회복 읽기 안 끝남`); d = await dom();
    ok(d.green && !d.rows.length, `${tag} ⑤ 회복했는데 화면 초록 아님 — ${d.rows.join(" | ")} / ${d.src.replace(/\n/g, " / ")}`);
    const n0 = calls; await pg.evaluate(() => { unlocked = false; }); await adv(11 * 60e3); ok(calls === n0, `${tag} ⑥ 잠긴 상태에서 읽음`);
    ok(errs.length === 0, `${tag}: JS 오류 ${errs.join(" / ")}`); await ctx.close(); }
  /* v05 피트 v04: 재조회 시작 직후 경계 — ① 화면 다시 보임(+1분 강제 재조회) ② 정기 재조회 정확한 10분 경계. 미응답 중 실제 화면에 초록 없어야 함 */
  for (const kind of ["force", "edge"]) { const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } }); let mode = "ok"; const T0 = Date.now();
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => { const u = r.request().url(); const J = j => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
      if (mode === "hang") return;
      if (/api\.github\.com\/repos\/[^/]+\/[^/?]+$/.test(u)) return J({ default_branch: "main" });
      if (/actions\/runs/.test(u)) return J({ workflow_runs: [{ name: "daily", display_title: "", status: "completed", conclusion: "success", created_at: new Date(T0).toISOString(), html_url: "https://github.com/x/y/actions/runs/1" }] });
      if (/ops\/monitor\.json/.test(u)) return J({ checked_at_utc: new Date(T0).toISOString(), incidents: [] });
      if (/_status\.json/.test(u)) return J({ files: { "a.json": { label: "가상", published: true, auto_check: "통과" } } });
      if (/_reverify\.json|approvals\//.test(u)) return J({ pending: [] });
      if (/ops\/changes\//.test(u)) return J({ runs: [] });
      return r.fulfill({ status: 404, body: "" }); });
    const pg = await ctx.newPage(); const errs = []; pg.on("pageerror", e => errs.push(e.message));
    await pg.clock.install({ time: T0 }); await pg.goto("http://127.0.0.1:8913/admin/index.html?demo=1&case=ok"); await pg.waitForSelector("#iss313");
    const idle = async () => { for (let i = 0; i < 100; i++) { if (!(await pg.evaluate(() => Object.values(SRC).some(v => v.busy)))) return true; await new Promise(z => setTimeout(z, 100)); } return false; };
    const dom = () => pg.evaluate(() => { const b = document.getElementById("iss313"); return { green: !!b.querySelector(".iss-ok"), unk: !!b.querySelector(".iss-unk"), src: b.querySelector(".iss-src").innerText, busy: Object.values(SRC).filter(v => v.busy).length }; });
    const tag = `경계 ${kind === "force" ? "다시 보임 +1분 강제 재조회" : "정기 재조회 10분 경계"}`;
    await pg.evaluate(() => { ISS_TEST = true; ISS_CASE = null; MON = null; GATES = null; RV = null; CHG = null; RUNS = null; RUNS_FROM = ""; ISS_TIMEOUT = 6 * 60e3; });
    await pg.evaluate(() => issTick(true, true)); ok(await idle(), `${tag}: 처음 읽기 안 끝남`); await pg.evaluate(() => render());
    let d = await dom(); ok(d.green, `${tag} ① 정상인데 초록 아님`);
    mode = "hang";
    if (kind === "force") { await pg.clock.runFor(60e3); await pg.evaluate(() => issTick(true)); }
    else { for (let t = 0; t < 12 * 60; t += 5) { await pg.clock.runFor(5e3); if (await pg.evaluate(() => Object.values(SRC).some(v => v.busy))) break; } }   /* 정기 재조회가 막 시작된 바로 그 순간 */
    d = await dom(); ok(d.busy === 5, `${tag} ② 5곳 다시 읽는 중이어야 함 (busy ${d.busy})`);
    ok(!d.green && d.unk && /확인 중/.test(d.src), `${tag} ② 다시 읽는 중(마지막 성공 10분 안)인데 화면에 초록 남음 — ${d.src.replace(/\n/g, " / ")}`);
    mode = "ok"; await pg.clock.runFor(7 * 60e3); await pg.evaluate(() => issTick(true)); ok(await idle(), `${tag} ③ 회복 읽기 안 끝남`); await pg.clock.runFor(31e3); d = await dom();
    ok(d.green, `${tag} ③ 회복했는데 초록 아님 — ${d.src.replace(/\n/g, " / ")}`);
    ok(errs.length === 0, `${tag}: JS 오류 ${errs.join(" / ")}`); await ctx.close(); }
  /* v06 피트 v05: 시안 숫자가 매번 같은지(무작위 없음) — 정상 견본 20번 열어 문제 줄 0, 방문 숫자 같음 */
  { const seen = new Set(); let rowsAny = 0;
    for (let k = 0; k < 20; k++) { const ctx = await br.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
      await ctx.addInitScript(() => { Math.random = () => 0.999; });   /* Math.random 을 일부러 비틀어도 시안 숫자가 안 바뀌어야 함 */
      const pg = await ctx.newPage(); await pg.goto("http://127.0.0.1:8913/admin/index.html?demo=1&case=ok"); await pg.waitForSelector("#iss313");
      const r = await pg.evaluate(() => ({ n: document.querySelectorAll("#iss313 .iss-row").length, v: JSON.stringify(CITIES.map(c => ((DATA.city[c.k].hits || [])[0] || {}).stats)) }));
      rowsAny += r.n; seen.add(r.v); await ctx.close(); }
    ok(rowsAny === 0, `시안 고정: 정상 견본 20번 중 문제 줄 ${rowsAny}개`); ok(seen.size === 1, `시안 고정: 방문 숫자가 열 때마다 다름(${seen.size}가지)`); }
  await br.close(); srv.close(); console.log("기존 넘침(운영판에도 있음):", [...known].join(" ; ")); console.log(`합계: 통과 ${pass} / 실패 ${fail}`); process.exit(fail ? 1 : 0);
})();
