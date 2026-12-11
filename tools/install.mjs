#!/usr/bin/env node
/*!
 * install.mjs — 이 폴더를 클로드 코드의 사용자 스킬 폴더에 설치 · 갱신한다.
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 *   node tools/install.mjs            → ~/.claude/skills/apps-script-github-front
 *   node tools/install.mjs --to <폴더>  → 다른 곳(예: 프로젝트의 .claude/skills/apps-script-github-front)
 *
 * - SKILL.md · README.md · README.en.md · LICENSE · files/ · tools/ · test/ 를 옮긴다(옛 files·tools·test 는 지우고 새로).
 * - LOCAL.md(내 학교 · 내 앱 메모)는 이 폴더에 있으면 함께 옮기고, 없으면 설치된 쪽 것을 그대로 둔다.
 * - 이미 스킬 폴더 안에서 돌렸으면(git clone 으로 바로 받은 경우) 아무것도 하지 않는다.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const i = argv.indexOf('--to');
const TO = path.resolve(i >= 0 && argv[i + 1] ? argv[i + 1] : path.join(os.homedir(), '.claude', 'skills', 'apps-script-github-front'));

if (path.relative(ROOT, TO) === '') {
  console.log('✓ 이미 스킬 폴더 안입니다 — 옮길 것이 없습니다: ' + TO);
  process.exit(0);
}
if (!fs.existsSync(path.join(ROOT, 'SKILL.md'))) {
  console.error('✗ SKILL.md 가 없습니다. 이 스크립트는 저장소 폴더 안의 tools/ 에서 돌려야 합니다.');
  process.exit(1);
}

fs.mkdirSync(TO, { recursive: true });
const FILES = ['SKILL.md', 'README.md', 'README.en.md', 'LICENSE'];
const DIRS = ['files', 'tools', 'test'];
for (const f of FILES) {
  if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(TO, f));
}
for (const d of DIRS) {
  fs.rmSync(path.join(TO, d), { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, d), path.join(TO, d), { recursive: true });
}
const local = path.join(ROOT, 'LOCAL.md');
let note = '';
if (fs.existsSync(local)) { fs.copyFileSync(local, path.join(TO, 'LOCAL.md')); note = ' · LOCAL.md 함께 옮김'; }
else if (fs.existsSync(path.join(TO, 'LOCAL.md'))) note = ' · 설치된 LOCAL.md 는 그대로 둠';

console.log('✓ 설치했습니다: ' + TO + note);
console.log('  클로드 코드를 새로 열면(새 대화) 스킬 목록에 apps-script-github-front 가 보입니다.');
