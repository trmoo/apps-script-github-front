#!/usr/bin/env node
/*!
 * serve-sample.mjs — 깃허브 화면 ↔ doPost 길을 브라우저로 끝까지 확인하는 시험대.
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 *   node test/serve-sample.mjs [--src <앱/src>] [--slow 1500] [--fail-vars 1]
 *     화면       http://127.0.0.1:5540/            (견본 · 또는 --src 로 준 앱)
 *     가짜 웹 앱  http://127.0.0.1:5541/exec       — 구글처럼 POST 에 302 로 답하고 결과는 /echo 에서 준다
 *
 * --src 로 다른 앱을 주면 그 앱의 .gs 를 이 시험대가 돌린다. SpreadsheetApp 같은 서비스가 필요한 앱은
 * 그 앱의 가짜 시트(가짜 SpreadsheetApp)를 쓰는 자기 시험대를 따로 만드는 편이 낫다 — loadGas(src, 덧붙일코드) 의 둘째 인자에 「var SpreadsheetApp = …」 같은 가짜 서비스를 적어 넘기면 된다.
 * 화면이 쿠키를 실어 보내면 「⚠ 쿠키」, 사전 요청이 오면 「⚠ OPTIONS」 가 찍힌다 — 둘 다 나오면 안 된다.
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildPage, parseArgs } from '../tools/build-gas-front.mjs';
import { loadGas } from './selftest-lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const o = parseArgs(process.argv.slice(2));
const SRC = o.src || path.join(HERE, 'sample');
const SLOW = Number(o.slow || 0);
let FAIL_VARS = Number(o['fail-vars'] || 0);      // 처음 몇 번의 템플릿 값 요청을 HTTP 500 으로 — 「다시 시도」 확인용
const PAGE_PORT = 5540, EXEC_PORT = 5541;
const EXEC = 'http://127.0.0.1:' + EXEC_PORT + '/exec';
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'gasfront-serve-'));

const pages = fs.readdirSync(SRC).filter((f) => /\.html$/i.test(f)).map((f) => f.replace(/\.html$/i, ''))
  .filter((n) => /<html|<!doctype/i.test(fs.readFileSync(path.join(SRC, n + '.html'), 'utf8')));
for (const p of pages) {
  const r = buildPage({ src: SRC, page: p, exec: EXEC, noindex: true,
    notice: '<b>gas-front 시험대</b> — 가짜 웹 앱 ' + EXEC + (SLOW ? ' · 응답을 ' + SLOW + 'ms 늦춤' : '') });
  fs.writeFileSync(path.join(OUT, p + '.html'), r.html);
  console.log('빌드 ' + p + '.html — 템플릿 값 ' + (r.vars.join(', ') || '없음') + (r.warnings.length ? ' · ⚠ ' + r.warnings.join(' / ') : ''));
}

const api = loadGas(SRC);
const echo = new Map();
let n = 0;
http.createServer((req, res) => {
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (req.headers.cookie) console.log('⚠ 쿠키가 실려 왔습니다: ' + req.headers.cookie);
  if (req.method === 'POST' && req.url === '/exec') {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (FAIL_VARS > 0 && /"fn":"__vars"/.test(body)) {
        FAIL_VARS--;
        console.log('doPost __vars → 일부러 500');
        res.writeHead(500, cors);
        res.end();
        return;
      }
      const out = api.doPost({ postData: { contents: body, type: req.headers['content-type'] } });
      const key = String(++n);
      echo.set(key, out.getContent());
      let fn = '?';
      try { fn = JSON.parse(body).fn; } catch (e) { /* 그대로 */ }
      console.log('doPost ' + fn + ' (' + (req.headers['content-type'] || '-') + ')');
      setTimeout(() => {
        res.writeHead(302, Object.assign({ Location: '/echo?k=' + key }, cors));
        res.end();
      }, SLOW);
    });
    return;
  }
  if (req.method === 'GET' && req.url.startsWith('/echo?k=')) {
    const key = req.url.slice('/echo?k='.length);
    const txt = echo.get(key);
    echo.delete(key);
    res.writeHead(txt ? 200 : 404, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, cors));
    res.end(txt || '{}');
    return;
  }
  if (req.method === 'OPTIONS') console.log('⚠ 사전 요청(OPTIONS)이 왔습니다 — Content-Type 이 text/plain 이 아닌 것 같습니다');
  res.writeHead(404, cors);
  res.end();
}).listen(EXEC_PORT, '127.0.0.1');

http.createServer((req, res) => {
  const name = req.url.split('?')[0].replace(/^\//, '').replace(/\.html$/, '') || 'index';
  const f = path.join(OUT, name + '.html');
  if (!pages.includes(name) || !fs.existsSync(f)) { res.writeHead(404); res.end('없음'); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(f));
}).listen(PAGE_PORT, '127.0.0.1', () => {
  console.log('gas-front 시험대 → http://127.0.0.1:' + PAGE_PORT + '/  (페이지: ' + pages.join(', ') + ')');
});
