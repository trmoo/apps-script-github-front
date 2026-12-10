#!/usr/bin/env node
/*!
 * check-gas-front.mjs — GasFront.gs 를 넣은 앱이 깃허브 화면으로 제대로 돌지 점검한다.
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 *   node check-gas-front.mjs --src <앱/src> [--ignore 이름,이름]
 *
 * 보는 것
 *   ① doPost 가 딱 하나이고 gasFrontDoPost_ 로 넘기는가 (같은 이름 함수가 둘이면 앱스 스크립트는 소리 없이 뒤의 것만 쓴다)
 *   ② gasFrontApi_ 목록 — 있는 함수인가 · 이름 끝이 _ 가 아닌가 · doGet · onOpen 같은 것이 섞이지 않았나
 *   ③ 화면(html)이 이름으로 부르는 서버 함수가 목록에 다 있는가 — 빠지면 깃허브 화면에서만 그 기능이 죽는다
 *   ④ 템플릿 값(<?!= BOOT ?>)이 있으면 gasFrontVars_ 가 그 이름을 돌려주는가
 *   ⑤ appsscript.json 에 webapp 설정이 있으면 「실행: 나 · 액세스: 모든 사용자(익명 포함)」 인가
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DENY = ['doGet', 'doPost', 'onOpen', 'onEdit', 'onInstall', 'onFormSubmit', 'onChange', 'onSelectionChange',
  'include', 'gasFrontApi_', 'gasFrontVars_', 'gasFrontDoPost_', 'gasFrontIsMine_'];

/** 주석 · 글자열을 걷어 낸 코드 (괄호 짝 맞추기용) */
function stripCode(s) {
  return s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/\/\/[^\n]*/g, (m) => ' '.repeat(m.length))
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, (m) => m[0] + ' '.repeat(m.length - 2) + m[0]);
}

/** function 이름( … ) { 몸통 } 의 몸통 (주석은 걷어 낸 것) */
function bodyOf(code, name) {
  const clean = stripCode(code);
  const m = new RegExp('^function\\s+' + name.replace(/\$/g, '\\$') + '\\s*\\([^)]*\\)\\s*\\{', 'm').exec(clean);
  if (!m) return null;
  let depth = 0;
  for (let i = m.index + m[0].length - 1; i < clean.length; i++) {
    if (clean[i] === '{') depth++;
    else if (clean[i] === '}' && --depth === 0) {
      /* 주석만 지우고 글자열은 살린 몸통 (키 이름이 글자열일 수도 있다) */
      const raw = code.slice(m.index + m[0].length, i);
      return raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    }
  }
  return null;
}

export function check(src, ignore) {
  const errors = [], warns = [], notes = [];
  ignore = new Set(ignore || []);
  const files = fs.readdirSync(src);
  const gsFiles = files.filter((f) => /\.gs$/i.test(f));
  if (!gsFiles.length) { errors.push('서버 파일(.gs)이 없습니다: ' + src); return { errors, warns, notes }; }
  const gs = gsFiles.map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  const funcs = [...stripCode(gs).matchAll(/^function\s+([A-Za-z_$][\w$]*)\s*\(/gm)].map((m) => m[1]);
  const defined = new Set(funcs);

  /* ① doPost */
  const nPost = funcs.filter((f) => f === 'doPost').length;
  if (nPost !== 1) errors.push('doPost 가 ' + nPost + '개입니다 — 딱 하나여야 합니다 (둘이면 앱스 스크립트는 뒤의 것만 씁니다).');
  if (!defined.has('gasFrontDoPost_')) errors.push('GasFront.gs 가 없습니다 (gasFrontDoPost_ 를 찾지 못함) — 스킬의 files/GasFront.gs 를 src 에 넣어 주세요.');
  const postBody = bodyOf(gs, 'doPost') || '';
  if (nPost === 1 && postBody.indexOf('gasFrontDoPost_(') < 0) errors.push('doPost 가 gasFrontDoPost_ 로 넘기지 않습니다.');

  /* ② 목록 */
  const apiBody = bodyOf(gs, 'gasFrontApi_');
  const listed = new Map();
  if (apiBody === null) errors.push('gasFrontApi_ 함수가 없습니다.');
  else {
    for (const m of apiBody.matchAll(/(?:^|[{,\s])['"]?([A-Za-z_$][\w$]*)['"]?\s*:\s*([A-Za-z_$][\w$]*)/g)) listed.set(m[1], m[2]);
    if (!listed.size) errors.push('gasFrontApi_ 목록이 비어 있습니다 — 화면이 부르는 함수를 넣어 주세요.');
  }
  for (const [k, v] of listed) {
    if (k !== v) warns.push('gasFrontApi_ 의 ' + k + ': ' + v + ' — 이름과 함수가 다릅니다 (화면은 ' + k + ' 로 부릅니다).');
    if (!defined.has(v)) errors.push('gasFrontApi_ 의 ' + v + ' 함수가 서버 파일에 없습니다 — 이대로 배포하면 doPost 가 모두 실패합니다.');
    if (/_$/.test(k)) errors.push('gasFrontApi_ 에 비공개 함수(' + k + ')가 있습니다 — 이름 끝 _ 는 google.script.run 도 부를 수 없는 함수입니다.');
    if (DENY.includes(k) || DENY.includes(v)) errors.push('gasFrontApi_ 에 ' + k + ' 를 넣으면 안 됩니다.');
    if (/^(setup|menu|reset|clear|delete|install)/i.test(v)) warns.push('gasFrontApi_ 에 ' + v + ' 가 있습니다 — 시트 준비 · 메뉴 함수라면 빼야 합니다 (누구나 부를 수 있게 됩니다).');
  }

  /* ③ 화면이 부르는 함수 */
  const htmlFiles = files.filter((f) => /\.html?$/i.test(f));
  const html = htmlFiles.map((f) => ({ f, t: fs.readFileSync(path.join(src, f), 'utf8') }));
  const publics = funcs.filter((f) => !/_$/.test(f) && !DENY.includes(f));
  const missing = [];
  for (const fn of publics) {
    const pats = [`'${fn}'`, `"${fn}"`, '`' + fn + '`', '.' + fn + '('];
    let where = null;
    for (const h of html) {
      for (const p of pats) {
        const i = h.t.indexOf(p);
        if (i >= 0) { where = h.f + ':' + h.t.slice(0, i).split('\n').length + '  ' + p; break; }
      }
      if (where) break;
    }
    if (where && !listed.has(fn) && !ignore.has(fn)) {
      missing.push(fn);
      errors.push('화면이 ' + fn + ' 를 부르는 것 같은데 gasFrontApi_ 에 없습니다 (' + where + ') — 넣거나, 서버 함수가 아니면 --ignore ' + fn);
    }
    if (!where && listed.has(fn)) warns.push(fn + ' 는 gasFrontApi_ 에 있지만 화면에서 부르는 곳을 못 찾았습니다 — 쓰지 않는 함수면 빼는 편이 안전합니다.');
  }

  /* ④ 템플릿 값 */
  const tvars = new Map();
  for (const h of html) {
    for (const m of h.t.matchAll(/<\?!?=\s*([A-Za-z_$][\w$]*)\s*;?\s*\?>/g)) {
      if (!tvars.has(m[1])) tvars.set(m[1], h.f);
    }
  }
  if (tvars.size) {
    const vb = bodyOf(gs, 'gasFrontVars_');
    if (vb === null) errors.push('템플릿 값(' + [...tvars.keys()].join(', ') + ')이 있는데 gasFrontVars_ 함수가 없습니다.');
    else {
      for (const [n, f] of tvars) {
        if (!new RegExp('(^|[{,\\s])[\'"]?' + n.replace(/\$/g, '\\$') + '[\'"]?\\s*:').test(vb)) {
          errors.push('gasFrontVars_ 가 ' + n + ' 를 돌려주지 않습니다 (' + f + ' 의 <?= ' + n + ' ?>) — 깃허브 화면에서는 빈 값이 됩니다.');
        }
      }
    }
    notes.push('템플릿 값: ' + [...tvars.keys()].join(', ') + ' — doGet 과 gasFrontVars_ 가 같은 값을 만드는지 눈으로 한 번 확인할 것.');
  }

  /* ⑤ 배포 설정 */
  const manifest = path.join(src, 'appsscript.json');
  if (fs.existsSync(manifest)) {
    let j = {};
    try { j = JSON.parse(fs.readFileSync(manifest, 'utf8')); } catch (e) { warns.push('appsscript.json 을 읽지 못했습니다.'); }
    if (j.webapp) {
      if (j.webapp.access && j.webapp.access !== 'ANYONE_ANONYMOUS') errors.push('appsscript.json 의 webapp.access 가 ' + j.webapp.access + ' 입니다 — 깃허브 화면은 ANYONE_ANONYMOUS(모든 사용자)여야 서버에 닿습니다.');
      if (j.webapp.executeAs && j.webapp.executeAs !== 'USER_DEPLOYING') errors.push('appsscript.json 의 webapp.executeAs 가 ' + j.webapp.executeAs + ' 입니다 — USER_DEPLOYING(나)이어야 합니다.');
    } else notes.push('appsscript.json 에 webapp 설정이 없습니다 — 배포할 때 「실행: 나 · 액세스: 모든 사용자」 로 고를 것.');
  }
  if (/Session\.getActiveUser\(\)/.test(gs)) warns.push('Session.getActiveUser() 를 씁니다 — 깃허브 화면(익명 요청)에서는 사용자를 알 수 없어 빈 값이 됩니다.');

  return { errors, warns, notes, listed: [...listed.keys()], vars: [...tvars.keys()], missing };
}

function main() {
  const a = process.argv.slice(2);
  const si = a.indexOf('--src');
  if (si < 0 || !a[si + 1]) { console.error('쓰는 법: node check-gas-front.mjs --src <앱/src> [--ignore 이름,이름]'); process.exit(2); }
  const ii = a.indexOf('--ignore');
  const ignore = ii >= 0 && a[ii + 1] ? a[ii + 1].split(',').map((s) => s.trim()).filter(Boolean) : [];
  const r = check(a[si + 1], ignore);
  r.notes.forEach((n) => console.log('  · ' + n));
  r.warns.forEach((w) => console.log('  ⚠ ' + w));
  r.errors.forEach((e) => console.log('  ✗ ' + e));
  if (r.missing.length) {
    console.log('\n  gasFrontApi_ 에 넣을 줄 (서버 함수가 맞는지 확인하고 붙여 넣기):');
    r.missing.forEach((n, i) => console.log('    ' + n + ': ' + n + (i < r.missing.length - 1 ? ',' : '')));
    console.log('');
  }
  if (r.errors.length) { console.log('✗ 깃허브 화면 점검 — 고칠 것 ' + r.errors.length + '가지'); process.exit(1); }
  console.log('✓ 깃허브 화면 점검 통과 — 부를 수 있는 함수 ' + r.listed.length + '개' + (r.vars.length ? ' · 템플릿 값 ' + r.vars.join(', ') : ''));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
