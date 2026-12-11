#!/usr/bin/env node
/*!
 * selftest.mjs — 이 스킬의 도구들이 맞게 도는지 스스로 시험한다.  node test/selftest.mjs
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 * ① GasFront.gs (doPost) — 목록 · 거절 · 템플릿 값 · 오류를 JSON 으로
 * ② gas-front.js (대역) — google.script.run 과 같은 모양 · 쿠키 없이 · text/plain · 실패 처리
 * ③ build-gas-front.mjs — include 펼치기 · 템플릿 값 · 스크립트 잠재우기 · 막아야 할 것
 * ④ check-gas-front.mjs — 견본은 통과 · 일부러 망가뜨린 것은 실패 (검사기가 헛돌지 않는지)
 * 브라우저에서 끝까지 보는 시험은 serve-sample.mjs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { buildPage } from '../tools/build-gas-front.mjs';
import { check } from '../tools/check-gas-front.mjs';
import { loadGas } from './selftest-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SAMPLE = path.join(HERE, 'sample');
const SHIM = fs.readFileSync(path.join(HERE, '..', 'files', 'gas-front.js'), 'utf8');
const EXEC = 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST1234/exec';

let pass = 0, fail = 0;
const queue = [];
function test(name, fn) { queue.push({ name, fn }); }
function ok(c, msg) { if (!c) throw new Error(msg || '참이어야 합니다'); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((msg ? msg + ' — ' : '') + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); }
const tick = (ms) => new Promise((r) => setTimeout(r, ms || 0));

function post(api, body) {
  const out = api.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body), type: 'text/plain' } });
  eq(out._m, 'application/json', 'JSON 으로 답해야 합니다');
  return JSON.parse(out.getContent());
}

/* ① doPost ─────────────────────────────────────────────── */
test('doPost — 목록에 있는 함수는 부르고 결과를 {ok, r} 로', () => {
  const api = loadGas(SAMPLE);
  eq(post(api, { gasFront: 1, fn: 'apiAdd', args: [2, 3] }), { ok: true, r: 5 });
  eq(post(api, { gasFront: 1, fn: 'apiHello', args: ['하늘'] }).r.msg, '안녕, 하늘');
});
test('doPost — 목록 밖 · 비공개 · 내장 이름은 거절', () => {
  const api = loadGas(SAMPLE);
  ['setupSheets', 'secret_', 'apiNothing', 'doGet', 'doPost', 'include', 'gasFrontApi_', '__proto__', 'constructor',
    'hasOwnProperty', 'toString', 'valueOf', '', 'apiAdd_'].forEach((fn) => {
    const r = post(api, { gasFront: 1, fn, args: [] });
    ok(r.ok === false && /부를 수 없는 함수/.test(r.err), fn + ' → ' + JSON.stringify(r));
  });
  ok(post(api, { gasFront: 1, fn: ['apiAdd'], args: [] }).ok === false, '이름이 글자가 아니면 거절');
});
test('doPost — 망가진 본문 · 너무 긴 본문 · 함수 안 오류도 JSON 으로', () => {
  const api = loadGas(SAMPLE);
  ['', '{', 'null', '[]', '"apiAdd"', '7'].forEach((b) => eq(post(api, b).ok, false, JSON.stringify(b)));
  const big = post(api, JSON.stringify({ gasFront: 1, fn: 'apiHello', args: ['a'.repeat(api.GAS_FRONT_MAX_BODY)] }));
  ok(big.ok === false && /너무 깁니다/.test(big.err));
  eq(post(api, { gasFront: 1, fn: 'apiFail', args: [] }), { ok: false, err: '일부러 낸 오류' });
  eq(JSON.parse(api.doPost(undefined).getContent()).ok, false);
});
test('doPost — args 가 배열이 아니면 빈 인자', () => {
  const api = loadGas(SAMPLE);
  eq(post(api, { gasFront: 1, fn: 'apiHello', args: { 0: 'x' } }).r.msg, '안녕, undefined');
});
test('doPost — __vars 는 gasFrontVars_ 의 값 (주소 값 · 페이지 이름 그대로)', () => {
  const api = loadGas(SAMPLE);
  const r = post(api, { gasFront: 1, fn: '__vars', page: 'index', params: { who: '민' } });
  eq(r, { ok: true, r: { BOOT: JSON.stringify({ closed: false, who: '민', ver: 7 }), PAGE: 'index' } });
  eq(post(api, { gasFront: 1, fn: '__vars', page: 'index', params: ['x'] }).r.BOOT, JSON.stringify({ closed: false, who: '', ver: 7 }));
  /* doGet 과 같은 값을 쓰는지 — 견본의 doGet 은 gasFrontVars_ 를 그대로 쓴다 */
  ok(/gasFrontVars_\(page, p\)/.test(fs.readFileSync(path.join(SAMPLE, 'Code.gs'), 'utf8')));
});
test('doPost — gasFrontVars_ 를 지운 앱이면 __vars 는 빈 값', () => {
  const src = fs.readFileSync(path.join(SAMPLE, 'GasFront.gs'), 'utf8').replace(/function gasFrontVars_[\s\S]*?\n\}\n/, '');
  const api = new Function('ContentService', src + '\nreturn { doPost: doPost };')({
    MimeType: { JSON: 'j' }, createTextOutput(t) { return { setMimeType() { return this; }, getContent() { return t; } }; }
  });
  eq(JSON.parse(api.doPost({ postData: { contents: '{"gasFront":1,"fn":"__vars"}' } }).getContent()), { ok: true, r: {} });
});
test('gasFrontIsMine_ — 원래 doPost 가 있는 앱에서 갈래 나누기', () => {
  const api = loadGas(SAMPLE);
  ok(api.gasFrontIsMine_({ postData: { contents: JSON.stringify({ gasFront: 1, fn: 'apiAdd', args: [] }) } }));
  ok(!api.gasFrontIsMine_({ postData: { contents: 'a=1&b=2' } }));
  ok(!api.gasFrontIsMine_({ postData: { contents: '{"fn":"apiAdd"}' } }));
  ok(!api.gasFrontIsMine_(undefined));
});

/* ② 대역 ─────────────────────────────────────────────────── */
function shimEnv(opts) {
  opts = opts || {};
  const api = loadGas(SAMPLE);
  const seen = [];
  const ctx = {
    console, setTimeout, Promise, JSON, Proxy, URLSearchParams, Object, Array, String, Error,
    location: { search: opts.search || '?who=하늘&who=바다&n=1', hash: '#t1' },
    fetch: async (url, init) => {
      seen.push({ url, init });
      if (opts.network) throw new TypeError('Failed to fetch');
      if (opts.html) return { ok: true, status: 200, text: async () => '<html>스크립트 함수(doPost)를 찾을 수 없습니다</html>' };
      if (opts.status) return { ok: false, status: opts.status, text: async () => '' };
      const out = api.doPost({ postData: { contents: init.body, type: init.headers['Content-Type'] } });
      return { ok: true, status: 200, text: async () => out.getContent() };
    }
  };
  ctx.window = ctx;
  ctx.GAS_FRONT = { exec: EXEC, page: 'index', deferred: false };
  if (opts.google) ctx.google = opts.google;
  vm.createContext(ctx);
  vm.runInContext(SHIM, ctx);
  return { ctx, seen };
}

test('대역 — 쿠키 없이 · POST · text/plain · 정한 주소로만 보낸다', async () => {
  const { ctx, seen } = shimEnv();
  let got;
  ctx.google.script.run.withSuccessHandler((r) => { got = r; }).apiAdd(4, 5);
  await tick(5);
  eq(got, 9);
  eq(seen.length, 1);
  eq(seen[0].url, EXEC);
  eq(seen[0].init.credentials, 'omit', '쿠키를 실으면 계정이 여러 개인 폰 문제가 돌아온다');
  eq(seen[0].init.method, 'POST');
  ok(/^text\/plain/.test(seen[0].init.headers['Content-Type']), 'text/plain 이어야 사전 요청이 안 생긴다');
  eq(Object.keys(seen[0].init.headers), ['Content-Type']);
  eq(JSON.parse(seen[0].init.body), { gasFront: 1, fn: 'apiAdd', args: [4, 5] });
});
test('대역 — withUserObject · 실패 처리기는 Error(서버 메시지)', async () => {
  const { ctx } = shimEnv();
  const log = [];
  ctx.google.script.run.withSuccessHandler((r, u) => log.push(['ok', r.msg, u])).withUserObject({ k: 1 }).apiHello('달');
  ctx.google.script.run.withSuccessHandler(() => log.push(['안 됨'])).withFailureHandler((e, u) => log.push(['fail', e instanceof Error || e.constructor.name === 'Error', e.message, u])).withUserObject(3).apiFail();
  ctx.google.script.run.withFailureHandler((e) => log.push(['막힘', e.message])).setupSheets();
  await tick(5);
  eq(log.find((x) => x[0] === 'ok'), ['ok', '안녕, 달', { k: 1 }]);
  eq(log.find((x) => x[0] === 'fail'), ['fail', true, '일부러 낸 오류', 3]);
  ok(/부를 수 없는 함수/.test(log.find((x) => x[0] === '막힘')[1]));
  ok(!log.some((x) => x[0] === '안 됨'));
});
test('대역 — 진짜처럼: google.script.run 을 읽을 때마다 새 실행기, with… 는 같은 실행기를 고친다', async () => {
  const { ctx } = shimEnv();
  const log = [];
  ctx.google.script.run.withSuccessHandler(() => log.push('새어 나감'));
  ctx.google.script.run.apiAdd(1, 1);                       // 앞의 처리기가 붙으면 안 된다
  const r = ctx.google.script.run;
  r.withSuccessHandler((n) => log.push('r ' + n));
  r.apiAdd(1, 2);                                           // 체인 없이 고친 실행기도 진짜처럼 처리기를 쓴다
  const base = ctx.google.script.run.withFailureHandler(() => log.push('실패'));
  base.withSuccessHandler((n) => log.push('A ' + n)).apiAdd(10, 0);
  base.withSuccessHandler((n) => log.push('B ' + n)).apiAdd(20, 0);
  await tick(5);
  ok(!log.includes('새어 나감'), JSON.stringify(log));
  ok(log.includes('r 3') && log.includes('A 10') && log.includes('B 20'), JSON.stringify(log));
  ok(r[ 'apiAdd' ] && typeof r.apiAdd === 'function');
  eq(r.then, undefined, 'then 이 있으면 await 이 멈춘다');
  eq(r.apiAdd(1, 1), undefined, '진짜처럼 아무것도 돌려주지 않는다');
});
test('대역 — 앱 코드의 runner[fn].apply(runner, args) 꼴도 된다', async () => {
  const { ctx } = shimEnv();
  let got;
  const runner = ctx.google.script.run.withSuccessHandler((v) => { got = v; });
  runner['apiAdd'].apply(runner, [7, 8]);
  await tick(5);
  eq(got, 15);
});
test('대역 — 연결 실패 · HTML 응답 · HTTP 오류는 실패 처리기로 (까닭을 알려 준다)', async () => {
  for (const [opt, re] of [[{ network: true }, /연결하지 못했습니다/], [{ html: true }, /JSON 대신 화면/], [{ status: 500 }, /HTTP 500/]]) {
    const { ctx } = shimEnv(opt);
    let msg = null;
    ctx.google.script.run.withFailureHandler((e) => { msg = e.message; }).apiAdd(1, 2);
    await tick(5);
    ok(re.test(msg || ''), JSON.stringify(opt) + ' → ' + msg);
  }
});
test('대역 — google.script.url.getLocation 은 이 페이지 주소', async () => {
  const { ctx } = shimEnv();
  let loc;
  ctx.google.script.url.getLocation((l) => { loc = l; });
  eq(loc, undefined, '진짜처럼 나중에 부른다');
  await tick(2);
  eq(JSON.parse(JSON.stringify(loc)), { hash: 't1', parameter: { who: '하늘', n: '1' }, parameters: { who: ['하늘', '바다'], n: ['1'] } });
});
test('대역 — 앱스 스크립트 안에서 열렸으면 손대지 않는다', () => {
  const real = { script: { run: 'REAL' } };
  const { ctx, seen } = shimEnv({ google: real });
  eq(ctx.google.script.run, 'REAL');
  eq(seen.length, 0);
});
test('대역 — 템플릿 값이 없는 페이지(deferred:false)는 아무것도 미리 보내지 않는다', async () => {
  const { seen } = shimEnv();
  await tick(5);
  eq(seen.length, 0);
});

/* ③ 빌드 ─────────────────────────────────────────────────── */
test('빌드 — include 펼치기 · 템플릿 값 자리 · 스크립트 잠재우기 · 대역이 맨 앞', () => {
  const r = buildPage({ src: SAMPLE, page: 'index', exec: EXEC, noindex: true, title: '견본 앱' });
  eq(r.includes, 2);
  eq(r.vars.sort(), ['BOOT', 'PAGE']);
  ok(r.deferred);
  eq(r.scripts, 2, '앱 스크립트 둘을 잠재운다 (대역 둘은 빼고)');
  ok(!/<\?/.test(r.html), '스크립틀릿이 남으면 안 된다');
  ok(r.html.indexOf('__GASFRONT_RAW_BOOT__') > 0 && r.html.indexOf('__GASFRONT_ESC_PAGE__') > 0);
  ok(/data-page="__GASFRONT_ESC_PAGE__"/.test(r.html), '속성 안의 <?= ?> 도 자리로');
  ok(/<style>body\{/.test(r.html), 'css.html 이 펼쳐졌다');
  const first = r.html.search(/<script\b/i);
  ok(r.html.startsWith('<script>window.GAS_FRONT = ', first), '첫 스크립트가 대역 설정');
  const cfg = JSON.parse(r.html.slice(first).match(/window\.GAS_FRONT = (\{.*?\});/)[1]);
  eq(cfg, { exec: EXEC, page: 'index', deferred: true });
  eq((r.html.match(/<script type="text\/x-gas-front"/g) || []).length, 2);
  ok(/<meta name="robots" content="noindex">/.test(r.html));
  ok(/<meta name="viewport"/.test(r.html) && /<title>견본 앱<\/title>/.test(r.html));
  ok(/^<!DOCTYPE html>/.test(r.html));
  ok(r.html.indexOf("credentials: 'omit'") > 0);
});
test('빌드 — 템플릿 값이 없으면 스크립트를 그대로 둔다', () => {
  const r = buildPage({ src: SAMPLE, page: 'teacher', exec: EXEC });
  eq(r.vars, []);
  ok(!r.deferred && r.scripts === 0);
  ok(!/text\/x-gas-front/.test(r.html.replace(/\/\*[\s\S]*?\*\//g, '').split('</head>')[1]));
  ok(/"deferred":false/.test(r.html));
});
test('빌드 — 막아야 할 것: /u/숫자 주소 · 꼴이 틀린 주소 · 코드 스크립틀릿 · 스크립트 밖 <?!= ?> · 없는 include', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gasfront-'));
  for (const f of fs.readdirSync(SAMPLE)) fs.copyFileSync(path.join(SAMPLE, f), path.join(tmp, f));
  const bad = (o, re) => { let msg = ''; try { buildPage(Object.assign({ src: tmp, page: 'index', exec: EXEC }, o)); } catch (e) { msg = e.message; } ok(re.test(msg), JSON.stringify(o) + ' → ' + msg); };
  bad({ exec: 'https://script.google.com/macros/u/4/s/AKfycbTESTtestTESTtestTEST1234/exec' }, /u\/숫자/);
  bad({ exec: 'https://example.com/exec' }, /꼴이 맞지 않습니다/);
  bad({ exec: 'https://script.google.com/macros/s/AKfycbTESTtestTESTtestTEST1234/dev' }, /꼴이 맞지 않습니다/);
  fs.writeFileSync(path.join(tmp, 'p1.html'), '<html><head></head><body><? if (x) { ?>a<? } ?></body></html>');
  bad({ page: 'p1' }, /흉내 낼 수 없는 스크립틀릿/);
  fs.writeFileSync(path.join(tmp, 'p2.html'), '<html><head></head><body><?!= RAWHTML ?></body></html>');
  bad({ page: 'p2' }, /스크립트 밖에 HTML/);
  fs.writeFileSync(path.join(tmp, 'p3.html'), "<html><head></head><body><?!= include('nope'); ?></body></html>");
  bad({ page: 'p3' }, /파일이 없습니다/);
  fs.writeFileSync(path.join(tmp, 'p4.html'), '<script>var a=1;</script><html><head></head><body><?= X ?></body></html>');
  bad({ page: 'p4' }, /첫 스크립트가 아닙니다/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
test('빌드 — include 가 템플릿을 평가하면 안쪽 include · 값까지 펼친다, 아니면 글자 그대로', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gasfront-'));
  fs.writeFileSync(path.join(tmp, 'Code.gs'), 'function include(n) {\n  return HtmlService.createTemplateFromFile(n).evaluate().getContent();\n}\n');
  fs.writeFileSync(path.join(tmp, 'index.html'), "<!DOCTYPE html><html><head><title>t</title><meta name=\"viewport\" content=\"x\"></head><body><?!= include('a'); ?></body></html>");
  fs.writeFileSync(path.join(tmp, 'a.html'), "<p>a</p><?!= include('b'); ?>");
  fs.writeFileSync(path.join(tmp, 'b.html'), '<script>var B = <?!= BOOT ?>;</script>');
  const r = buildPage({ src: tmp, page: 'index', exec: EXEC });
  eq(r.includes, 2);
  eq(r.vars, ['BOOT']);
  fs.writeFileSync(path.join(tmp, 'Code.gs'), 'function include(n) {\n  return HtmlService.createHtmlOutputFromFile(n).getContent();\n}\n');
  const r2 = buildPage({ src: tmp, page: 'index', exec: EXEC });
  eq(r2.includes, 1, 'raw include 는 안쪽을 펼치지 않는다');
  ok(r2.html.indexOf("<?!= include('b'); ?>") > 0, '앱스 스크립트처럼 글자 그대로 나간다');
  ok(r2.warnings.some((w) => /글자 그대로/.test(w)));
  fs.rmSync(tmp, { recursive: true, force: true });
});

/* ④ 점검 ─────────────────────────────────────────────────── */
test('점검 — 견본은 통과', () => {
  const r = check(SAMPLE);
  eq(r.errors, [], r.errors.join('\n'));
  eq(r.listed.sort(), ['apiAdd', 'apiFail', 'apiHello']);
  eq(r.vars.sort(), ['BOOT', 'PAGE']);
});
test('점검 — 일부러 망가뜨리면 잡는다 (검사기가 헛돌지 않는지)', () => {
  const cases = [
    ['목록에서 apiAdd 빠짐', (g) => g.replace('    apiAdd: apiAdd,\n', ''), /apiAdd 를 부르는 것 같은데/],
    ['없는 함수', (g) => g.replace('apiFail: apiFail', 'apiFail: apiFail, apiGone: apiGone'), /apiGone 함수가 서버 파일에 없습니다/],
    ['비공개 함수', (g) => g.replace('apiFail: apiFail', 'apiFail: apiFail, secret_: secret_'), /비공개 함수/],
    ['doGet 을 엶', (g) => g.replace('apiFail: apiFail', 'apiFail: apiFail, doGet: doGet'), /doGet 를 넣으면 안 됩니다/],
    ['doPost 둘', (g) => g + '\nfunction doPost(e) { return 1; }\n', /doPost 가 2개/],
    ['doPost 가 안 넘김', (g) => g.replace('function doPost(e) {\n  return gasFrontDoPost_(e);', 'function doPost(e) {\n  return 1;'), /넘기지 않습니다/],
    ['BOOT 빠짐', (g) => g.replace("BOOT: JSON.stringify(clientBoot_(params)),\n", ''), /BOOT 를 돌려주지 않습니다/],
    ['GasFront 없음', () => '', /GasFront\.gs 가 없습니다/]
  ];
  for (const [name, edit, re] of cases) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gasfront-'));
    for (const f of fs.readdirSync(SAMPLE)) fs.copyFileSync(path.join(SAMPLE, f), path.join(tmp, f));
    const p = path.join(tmp, 'GasFront.gs');
    fs.writeFileSync(p, edit(fs.readFileSync(p, 'utf8')));
    const r = check(tmp);
    ok(r.errors.some((e) => re.test(e)), name + ' → ' + JSON.stringify(r.errors));
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
test('점검 — 주석 처리한 목록 줄은 목록이 아니다 · --ignore 는 그 이름만 넘긴다', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gasfront-'));
  for (const f of fs.readdirSync(SAMPLE)) fs.copyFileSync(path.join(SAMPLE, f), path.join(tmp, f));
  const p = path.join(tmp, 'GasFront.gs');
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('    apiAdd: apiAdd,\n', '    // apiAdd: apiAdd,\n'));
  ok(check(tmp).errors.some((e) => /apiAdd 를 부르는 것 같은데/.test(e)));
  eq(check(tmp, ['apiAdd']).errors, []);
  fs.writeFileSync(path.join(tmp, 'appsscript.json'), JSON.stringify({ webapp: { access: 'DOMAIN', executeAs: 'USER_ACCESSING' } }));
  const r = check(tmp, ['apiAdd']);
  ok(r.errors.some((e) => /ANYONE_ANONYMOUS/.test(e)) && r.errors.some((e) => /USER_DEPLOYING/.test(e)));
  fs.rmSync(tmp, { recursive: true, force: true });
});

/* ⑤ 공개본 — 이 컴퓨터의 경로 · 실제 배포 주소가 섞이지 않았는지 ─────────── */
test('공개본 — 파일에 컴퓨터 경로 · 실제 배포 ID 가 없다 (LOCAL.md · CLAUDE.md 는 빼고)', () => {
  const ROOT = path.join(HERE, '..');
  const SKIP = new Set(['.git', 'node_modules', 'LOCAL.md', 'CLAUDE.md', '_old']);
  const bad = [
    [/\b[A-Za-z]:[\\/](?![\\/])/, '드라이브 경로'],
    [/[\\/]Users[\\/]/, '사용자 폴더 경로'],
    [/AKfycb[\w-]{30,}/, '실제 웹 앱 배포 ID'],
    [/docs\.google\.com\/spreadsheets\/d\/[\w-]{20,}/, '실제 시트 주소']
  ];
  const self = fileURLToPath(import.meta.url);           // 이 시험 파일 자신은 검사 무늬가 들어 있어 뺀다
  const found = [];
  (function walk(dir) {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      if (SKIP.has(f.name)) continue;
      const p = path.join(dir, f.name);
      if (f.isDirectory()) { walk(p); continue; }
      if (path.resolve(p) === path.resolve(self)) continue;
      const s = fs.readFileSync(p, 'utf8');
      for (const [re, what] of bad) if (re.test(s)) found.push(path.relative(ROOT, p) + ' — ' + what);
    }
  })(ROOT);
  eq(found, []);
});

for (const t of queue) {
  try { await t.fn(); pass++; console.log('  ✓ ' + t.name); }
  catch (e) { fail++; console.log('  ✗ ' + t.name + '\n      ' + e.message); }
}
console.log((fail ? '✗' : '✓') + ' apps-script-github-front 자체 시험 ' + pass + '/' + (pass + fail));
process.exit(fail ? 1 : 0);
