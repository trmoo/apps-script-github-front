/*!
 * selftest-lib.mjs — 시험과 시험대가 함께 쓰는 도우미
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 */
import fs from 'node:fs';
import path from 'node:path';

/** 앱의 .gs 파일을 모두 이어 붙여 돌린다 (ContentService 는 흉내) */
export function loadGas(src, extra) {
  const code = fs.readdirSync(src).filter((f) => /\.gs$/i.test(f)).map((f) => fs.readFileSync(path.join(src, f), 'utf8')).join('\n') + (extra || '');
  const names = [...new Set([...code.matchAll(/^(?:function\s+([A-Za-z_$][\w$]*)|var\s+([A-Za-z_$][\w$]*))/gm)].map((m) => m[1] || m[2]))];
  const ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput(t) { return { _t: t, _m: '', setMimeType(m) { this._m = m; return this; }, getContent() { return this._t; } }; }
  };
  const HtmlService = {};
  return new Function('ContentService', 'HtmlService', code + '\nreturn {' + names.map((n) => n + ': ' + n).join(', ') + '};')(ContentService, HtmlService);
}

