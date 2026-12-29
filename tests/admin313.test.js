// 313 시험: '오늘 확인할 문제' 칸 — 가상 사례 6개 × 화면 폭·글자 크기, 키·개인정보 표시 0
const { chromium } = require("/opt/npm-tools/node_modules/playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = process.argv[2], OUT = process.argv[3]; fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(ROOT, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": f.endsWith(".html") ? "text/html; charset=utf-8" : f.endsWith(".webp") ? "image/webp" : "application/octet-stream" }); r.end(b); }); }).listen(8913);
let pass = 0, fail = 0; const known = new Set(); const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log("실패 |", m); } };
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
    if (ex.none) ok(r.ok && r.rows.length === 0, `${tag}: 정상인데 문제 줄이 보임`);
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
  await br.close(); srv.close(); console.log("기존 넘침(운영판에도 있음):", [...known].join(" ; ")); console.log(`합계: 통과 ${pass} / 실패 ${fail}`); process.exit(fail ? 1 : 0);
})();
