// 진단: 가상 방문 숫자를 '어제만 0'으로 만들면(Math.random 고정) 정상 견본에 '어제 방문 절반 아래' 줄이 생기는지 — 커밋별 비교
const { chromium } = require("/opt/npm-tools/node_modules/playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = process.argv[2], PORT = +process.argv[3];
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; fs.readFile(path.join(ROOT, p), (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": "text/html; charset=utf-8" }); r.end(b); }); }).listen(PORT);
(async () => { const br = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const out = {};
  for (const mode of ["low", "normal"]) { const ctx = await br.newContext(); await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, r => r.abort());
    if (mode === "low") await ctx.addInitScript(() => { let n = 0; Math.random = () => { n++; return ((n - 1) % 30) === 28 ? 0 : 0.99; }; });   /* 30일 중 어제(29번째)만 가장 낮게 */
    const pg = await ctx.newPage(); await pg.goto(`http://127.0.0.1:${PORT}/admin/index.html?demo=1&case=ok`); await pg.waitForSelector("#iss313");
    out[mode] = await pg.evaluate(() => [...document.querySelectorAll("#iss313 .iss-row")].map(x => x.innerText.replace(/\s+/g, " ").trim()));
    await ctx.close(); }
  console.log(JSON.stringify(out)); await br.close(); srv.close(); })();
