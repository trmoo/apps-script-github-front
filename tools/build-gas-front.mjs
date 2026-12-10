#!/usr/bin/env node
/*!
 * build-gas-front.mjs — 앱스 스크립트 웹 앱의 화면을 깃허브 Pages 용 HTML 한 장으로 만든다.
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 *   node build-gas-front.mjs --src <앱/src> --page index --exec <웹 앱 /exec 주소> --out <파일>
 *        [--title "제목"] [--noindex] [--include-fn include] [--notice "<b>알림</b>"]
 *
 * 하는 일
 *   ① <?!= include('x') ?> 를 x.html 내용으로 펼친다 (Code.gs 의 include 가 템플릿을 평가하면 안쪽도 펼친다)
 *   ② 남은 <?!= 이름 ?> · <?= 이름 ?> 는 「실행할 때 서버에서 받아 채울 자리」 로 바꾸고,
 *      그런 자리가 있으면 페이지의 스크립트를 모두 잠재운다 (gas-front.js 가 값을 받은 뒤 차례대로 깨운다)
 *   ③ 맨 앞에 gas-front.js(google.script.run 대역)를 끼워 넣는다
 *   ④ doGet 의 setTitle · addMetaTag('viewport') 처럼 앱스 스크립트가 붙여 주던 것을 채운다
 * 그 밖의 스크립틀릿(<? if … ?> 같은 코드)은 깃허브 화면에서 흉내 낼 수 없어 멈춘다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SHIM = path.join(HERE, '..', 'files', 'gas-front.js');

const EXEC_OK = /^(https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec|http:\/\/(127\.0\.0\.1|localhost):\d+\/[\w\/-]*)$/;

export function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) throw new Error('알 수 없는 인자: ' + a);
    const k = a.slice(2);
    if (k === 'noindex') { o.noindex = true; continue; }
    const v = argv[++i];
    if (v === undefined) throw new Error('--' + k + ' 다음에 값이 없습니다.');
    o[k] = v;
  }
  return o;
}

/** HTML 속성 글자 → { 이름: 값 } */
function parseAttrs(s) {
  const out = {};
  const re = /([^\s=\/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    out[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
  }
  return out;
}

function attrEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function lineOf(text, idx) { return text.slice(0, idx).split('\n').length; }

/** 서버 파일(.gs)들에서 include 함수가 무엇이고, 템플릿을 평가하는지 알아낸다 */
export function detectInclude(src, name) {
  const gs = fs.readdirSync(src).filter((f) => /\.gs$/i.test(f)).map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  const fnName = name || 'include';
  const m = gs.match(new RegExp('function\\s+' + fnName + '\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}'));
  if (!m) return { name: fnName, mode: 'raw', found: false };
  return { name: fnName, mode: /createTemplateFromFile/.test(m[1]) ? 'template' : 'raw', found: true };
}

/**
 * 템플릿 하나를 깃허브용 HTML 로 바꾼다.
 * 돌려주는 값: { html, vars: [이름…], deferred, includes: n, warnings: [], scripts: n }
 */
export function buildPage(opts) {
  const src = opts.src;
  const page = opts.page || 'index';
  const exec = String(opts.exec || '');
  if (/\/macros\/u\/\d+\//.test(exec)) throw new Error('--exec 에 …/macros/u/숫자/… 주소가 들어왔습니다. 배포 관리에서 복사한 …/macros/s/…/exec 주소를 넣어 주세요.');
  if (!EXEC_OK.test(exec)) throw new Error('--exec 주소 꼴이 맞지 않습니다 (https://script.google.com/macros/s/…/exec): ' + exec);
  const file = path.join(src, page + '.html');
  if (!fs.existsSync(file)) throw new Error('템플릿 파일이 없습니다: ' + file);
  const inc = detectInclude(src, opts['include-fn']);
  const warnings = [];
  if (!inc.found) warnings.push('서버 파일에서 ' + inc.name + '() 함수를 찾지 못했습니다 — include 를 글자 그대로 펼칩니다.');

  /* ① include 펼치기 */
  let includes = 0;
  const incRe = new RegExp('<\\?!=\\s*' + inc.name + '\\(\\s*([\'"])([^\'"]+)\\1\\s*\\)\\s*;?\\s*\\?>', 'g');
  function expand(text, depth, from) {
    return text.replace(incRe, (all, q, name) => {
      const f = path.join(src, name.replace(/\.html$/i, '') + '.html');
      if (!fs.existsSync(f)) throw new Error(from + ' 의 ' + all + ' — ' + f + ' 파일이 없습니다.');
      includes++;
      const body = fs.readFileSync(f, 'utf8');
      if (inc.mode === 'template') {
        if (depth > 20) throw new Error('include 가 너무 깊습니다(되부르기?): ' + name);
        return expand(body, depth + 1, name + '.html');
      }
      if (/<\?/.test(body)) warnings.push(name + '.html 안의 <? ?> 는 앱스 스크립트에서도 평가되지 않고 글자 그대로 나갑니다 (include 가 createHtmlOutputFromFile 이라서).');
      return body.replace(/<\?/g, '\u0000LT_Q\u0000');   // 평가되지 않는 글자 — 아래 스크립틀릿 검사에서 빼 둔다
    });
  }
  let html = expand(fs.readFileSync(file, 'utf8'), 0, page + '.html');

  /* ② 남은 스크립틀릿 */
  const scripts = [];
  const scrRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let sm;
  while ((sm = scrRe.exec(html)) !== null) scripts.push({ start: sm.index, end: sm.index + sm[0].length });
  const inScript = (i) => scripts.some((s) => i > s.start && i < s.end);

  const vars = new Set();
  const bad = [];
  html = html.replace(/<\?(!?=)?([\s\S]*?)\?>/g, (all, kind, body, idx) => {
    const m = body.trim().replace(/;$/, '').trim().match(/^[A-Za-z_$][\w$]*$/);
    if (!kind || !m) { bad.push('  ' + lineOf(html, idx) + '번째 줄: ' + all.slice(0, 80)); return all; }
    const name = m[0];
    const sc = inScript(idx);
    if (kind === '!=' && !sc) { bad.push('  ' + lineOf(html, idx) + '번째 줄: ' + all + ' — 스크립트 밖에 HTML 을 그대로 끼워 넣는 값은 지원하지 않습니다.'); return all; }
    if (kind === '=' && sc) warnings.push(all + ' — 스크립트 안의 <?= ?> 는 HTML 이스케이프로만 흉내 냅니다(앱스 스크립트의 문맥별 이스케이프와 다를 수 있음). 값이 낱말·숫자뿐이면 같습니다.');
    vars.add(name);
    return '__GASFRONT_' + (kind === '!=' ? 'RAW' : 'ESC') + '_' + name + '__';
  });
  if (bad.length) throw new Error('깃허브 화면에서 흉내 낼 수 없는 스크립틀릿이 있습니다:\n' + bad.join('\n'));
  html = html.replace(/\u0000LT_Q\u0000/g, '<?');

  /* 스크립트 잠재우기 — 템플릿 값이 있을 때만 (값을 받기 전에 돌면 안 되므로) */
  const deferred = vars.size > 0;
  let nScripts = 0;
  if (deferred) {
    html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, (all, attrs, body) => {
      nScripts++;
      return '<script type="text/x-gas-front" data-gf="' + attrEsc(JSON.stringify(parseAttrs(attrs))) + '">' + body + '</script>';
    });
  }

  /* ③ ④ 머리에 넣을 것 */
  const cfg = { exec, page, deferred };
  const head = [];
  if (!/<meta[^>]+charset/i.test(html)) head.push('<meta charset="utf-8">');
  if (!/<meta[^>]+name=["']?viewport/i.test(html)) {
    head.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
    warnings.push('viewport 메타가 없어 넣었습니다 (doGet 의 addMetaTag 와 같게 맞췄는지 확인).');
  }
  if (opts.noindex) head.push('<meta name="robots" content="noindex">');
  if (opts.title) {
    if (/<title>[\s\S]*?<\/title>/i.test(html)) html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + attrEsc(opts.title) + '</title>');
    else head.push('<title>' + attrEsc(opts.title) + '</title>');
  } else if (!/<title>/i.test(html)) {
    warnings.push('<title> 이 없습니다 — doGet 의 setTitle 과 같은 제목을 --title 로 넣어 주세요.');
  }
  head.push('<script>window.GAS_FRONT = ' + JSON.stringify(cfg).replace(/</g, '\\u003c') + ';</script>');
  head.push('<script>\n' + fs.readFileSync(SHIM, 'utf8') + '\n</script>');
  const block = head.join('\n');

  if (/<head\b[^>]*>/i.test(html)) html = html.replace(/<head\b[^>]*>/i, (h) => h + '\n' + block);
  else if (/<html\b[^>]*>/i.test(html)) html = html.replace(/<html\b[^>]*>/i, (h) => h + '\n<head>\n' + block + '\n</head>');
  else html = block + '\n' + html;
  if (!/^\s*<!doctype html>/i.test(html)) {
    warnings.push('<!DOCTYPE html> 이 없어 맨 앞에 넣었습니다.');
    html = '<!DOCTYPE html>\n' + html;
  }
  if (opts.notice) {
    const bar = '<div class="gas-front-notice" style="padding:10px 16px;background:#fff7d6;border-bottom:1px solid #e5c76b;font:15px/1.5 system-ui,sans-serif">' + opts.notice + '</div>';
    if (/<body\b[^>]*>/i.test(html)) html = html.replace(/<body\b[^>]*>/i, (b) => b + '\n' + bar);
    else warnings.push('<body> 가 없어 --notice 를 넣지 못했습니다.');
  }

  /* 맨 앞 스크립트가 대역인지 — 앱 스크립트가 먼저 돌면 google.script 가 없다 */
  const firstScript = html.search(/<script\b/i);
  if (!html.startsWith('<script>window.GAS_FRONT = ', firstScript)) {
    throw new Error('대역 스크립트가 페이지의 첫 스크립트가 아닙니다 — <head> 앞에 스크립트가 있는지 확인해 주세요.');
  }
  return { html, vars: [...vars], deferred, includes, warnings, scripts: nScripts };
}

function main() {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error('✗ ' + e.message); process.exit(2); }
  if (!o.src || !o.exec || !o.out) {
    console.error('쓰는 법: node build-gas-front.mjs --src <앱/src> --page index --exec <…/exec> --out <파일> [--title 제목] [--noindex] [--include-fn include] [--notice HTML]');
    process.exit(2);
  }
  try {
    const r = buildPage(o);
    fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
    fs.writeFileSync(o.out, r.html);
    console.log('✓ ' + o.out + '  (' + Buffer.byteLength(r.html) + '바이트)');
    console.log('  include 펼침 ' + r.includes + '개 · 템플릿 값 ' + (r.vars.length ? r.vars.join(', ') + ' → 실행할 때 서버에서 받음 (스크립트 ' + r.scripts + '개 잠재움)' : '없음'));
    r.warnings.forEach((w) => console.log('  ⚠ ' + w));
  } catch (e) {
    console.error('✗ ' + e.message);
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
