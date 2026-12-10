---
name: apps-script-github-front
description: 앱스 스크립트(Apps Script) 웹 앱이 구글 계정이 여러 개 로그인된 폰(크롬 · 구글 앱)에서 주소가 …/macros/u/4/s/… 로 바뀌며 열리지 않는 문제를 푼다 — 같은 화면을 깃허브 Pages 에서 띄우고, 화면은 구글 쿠키 없이 웹 앱의 doPost 로 서버를 부른다. 화면 코드(google.script.run)는 고치지 않는다. 앱스 스크립트 웹 앱을 학생 폰에 배포할 때, QR · 공유 링크를 만들 때, 「/u/4」 「/u/1」 「폰에서 안 열림」 「크롬에서 안 들어가짐」 「계정이 여러 개」 「깃허브에서 앱스 스크립트 화면 띄우기」 「Apps Script web app multiple Google accounts」 같은 말이 나오면 쓴다.
---

# 앱스 스크립트 웹 앱 → 깃허브 화면 (apps-script-github-front)

> © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 쓰셔도 됩니다(LICENSE).
> 원본: https://github.com/trmoo/apps-script-github-front

**이 스킬 폴더에 `LOCAL.md` 가 있으면 먼저 읽는다.** 이 컴퓨터 · 학교에서 이 스킬을 적용한 앱(본보기 경로 ·
그 앱만의 함정)을 사용자가 적어 두는 곳이다. 공개 저장소에는 없다.

## 왜 필요한가
폰의 크롬 · 구글 앱에 구글 계정이 둘 이상 로그인되어 있으면 웹 앱 주소(`…/macros/s/…/exec`)가
`…/macros/u/4/s/…` 로 바뀌며 「열 수 없음」 이 된다. 구글 쪽 버그라 배포 설정이나 앱 코드로는 못 피한다.
학생 폰은 대개 이 상태라서 QR 로 나눠 주면 반에서 여럿이 못 들어온다.

**해결:** 같은 화면을 깃허브 Pages 에서 띄우고, 화면이 **구글 쿠키 없이**(`credentials: 'omit'`)
웹 앱의 `doPost` 를 부른다. 구글은 POST 에 302 로 답하고, 결과는 `script.googleusercontent.com` 에서
`Access-Control-Allow-Origin: *` 를 붙여 준다. 그래서 브라우저가 막지 않는다.
처음 적용한 학생 자리 배정 앱(2026-11)에서, 계정이 여러 개인 실제 폰으로 열리는 것까지 확인했다.

## 먼저 가리기 — 이 방법이 맞는 앱인가
하나라도 걸리면 멈추고 사용자에게 알린다.
- 배포 설정이 **「실행: 나 · 액세스: 모든 사용자」** 인가. 「Google 계정이 있는 모든 사용자」 면 쿠키 없는 요청이
  로그인 화면으로 넘어가 서버에 닿지 못한다. 학교 계정(Workspace) 정책이 익명 액세스를 막는 경우도 같다.
- 사용자를 **구글 로그인으로 알아보는 앱**(`Session.getActiveUser()`)이 아닌가. 그런 앱은 깃허브 화면에서 사용자를 알 수 없다.
  학번 · 비밀번호처럼 앱이 **스스로 로그인**을 받는 앱이면 된다.
- 화면이 `google.script.run` 에 **폼 요소**를 통째로 넘기지 않는가(파일 올리기 포함). 대역은 막고 알린다.
- 화면이 `google.script.history` · `google.script.host` 를 쓰지 않는가(대역에 없다 — `run` 과 `url.getLocation` 만 있다).
- 템플릿에 `<? if … ?>` 같은 **코드 스크립틀릿**이 없는가. `<?!= include('x') ?>` 와 `<?!= 이름 ?>` · `<?= 이름 ?>` 만 된다.

## 들어 있는 것 (이 스킬 폴더)
| 파일 | 하는 일 |
|---|---|
| `files/GasFront.gs` | 앱 `src/` 에 넣는 서버 조각. `doPost` + 부를 수 있는 함수 목록 `gasFrontApi_()` + 템플릿 값 `gasFrontVars_()` |
| `files/gas-front.js` | `google.script.run` 대역(빌드가 페이지 맨 앞에 끼워 넣는다). 템플릿 값이 있으면 받아 채운 뒤 잠재운 스크립트를 차례대로 깨운다 |
| `tools/check-gas-front.mjs` | 점검 — doPost 하나 · 목록이 화면이 부르는 함수와 맞는지 · 템플릿 값 · 배포 설정. **목록에 넣을 줄을 뽑아 준다** |
| `tools/build-gas-front.mjs` | 템플릿 하나 → 깃허브용 HTML 한 장 (include 펼치기 · 값 자리 · 제목 · viewport · noindex) |
| `tools/install.mjs` | 이 폴더를 `~/.claude/skills/apps-script-github-front` 로 설치 · 갱신 (`LOCAL.md` 는 지키거나 함께 옮긴다) |
| `test/selftest.mjs` | 스킬 자체 시험 (`node test/selftest.mjs`) |
| `test/serve-sample.mjs` | 브라우저 시험대 — 구글처럼 302 로 답하는 가짜 웹 앱. `--src` 로 서비스가 필요 없는 앱도 돌린다 |

아래에서 `<스킬>` 은 이 폴더의 경로다(보통 `~/.claude/skills/apps-script-github-front`).
앱 쪽은 `src/` 에 `Code.gs` · `index.html` 같은 앱스 스크립트 파일이 들어 있는 짜임을 가정한다(clasp 로 받은 폴더와 같다).
짜임이 다르면 `--src` 에 앱스 스크립트 파일이 있는 폴더를 준다.

## 순서
0. 앱 폴더의 `CLAUDE.md` · `README` 를 먼저 읽는다. 앱에 가짜 시트 시험 · 꾸러미(붙여넣기용 묶음) · 깃허브 Pages 빌드 · 점검 스크립트가 있는지 본다.
1. **서버 조각 넣기** — `files/GasFront.gs` 를 앱 `src/` 로 복사한다.
   앱에 이미 `doPost` 가 있으면 GasFront.gs 의 `doPost` 를 지우고, 원래 `doPost` 맨 앞에
   `if (gasFrontIsMine_(e)) return gasFrontDoPost_(e);` 를 넣는다. 같은 이름 함수가 둘이면 앱스 스크립트는 소리 없이 뒤의 것만 쓴다.
   머리 주석의 © 줄과 원본 주소는 지우지 않는다(LICENSE 의 조건).
2. **목록 채우기** — 다음을 돌린다.
   ```bash
   node "<스킬>/tools/check-gas-front.mjs" --src <앱>/src
   ```
   출력 끝의 「넣을 줄」을 `gasFrontApi_()` 에 붙인다. 하나하나 **서버 함수가 맞는지** 눈으로 본다.
   서버 함수가 아니면 `--ignore 이름` 으로 넘긴다. 시트 준비 · 메뉴 · 초기화 함수는 절대 넣지 않는다(누구나 부를 수 있게 된다).
3. **템플릿 값** — `doGet` 이 `t.BOOT = …` 처럼 넣던 값을 `gasFrontVars_(page, params)` 가 똑같이 돌려주게 한다.
   어긋나지 않게 doGet 이 그 함수를 쓰도록 고치는 것이 가장 좋다.
   ```js
   function doGet(e) {
     var p = (e && e.parameter) || {};
     var page = p.page === 'teacher' ? 'teacher' : 'index';
     var t = HtmlService.createTemplateFromFile(page);
     var v = gasFrontVars_(page, p);
     for (var k in v) t[k] = v[k];
     return t.evaluate().setTitle(…).addMetaTag('viewport', 'width=device-width, initial-scale=1');
   }
   ```
   `?api=` 처럼 doGet 이 다른 갈래로 먼저 빠지는 부분은 그대로 둔다. 다시 2의 점검을 돌려 ✓ 가 나오게 한다.
4. **앱 안의 점검 · 꾸러미에 새 파일 알리기** — 앱의 꾸러미(붙여넣는 순서) · 점검(서버 함수 목록 · 저작권 · 파일 목록) ·
   시험(`Code.gs` 하나만 읽는지)이 `GasFront.gs` 를 받아들이는지 본다. 파일 목록을 박아 둔 곳이 많다.
   가짜 시트 시험이 있으면 doPost 시험을 더한다. 볼 것:
   목록 = 화면이 부르는 함수 · 목록 밖 · `_` 로 끝나는 이름 · `__proto__` 는 거절 · 망가진 본문에도 JSON 으로 답함 ·
   응답에 비밀번호 같은 개인정보가 없음.
5. **깃허브 화면 만들기** — 페이지(템플릿)마다 한 번씩 만든다.
   ```bash
   node "<스킬>/tools/build-gas-front.mjs" --src <앱>/src --page index --exec <…/exec 주소> --out <앱>/dist/site/app/index.html --title "doGet 의 setTitle 과 같은 제목" --noindex
   ```
   앱에 깃허브 Pages 빌드 스크립트가 있으면 거기서 부르게 붙인다. 배포 주소는 **한 곳**(예: `exec-url.txt`)에만 적고 거기서 읽는다.
   `/macros/u/숫자/` 주소는 빌드가 거절한다. 반드시 배포 관리에서 복사한 `…/macros/s/…/exec` 를 쓴다.
   - 체험판(가짜 시트)과 같은 Pages 주소에 두면 `sessionStorage` · `localStorage` 이름이 겹친다.
     체험판 쪽 열쇠에 `demo:` 같은 앞말을 붙여 가른다.
   - 빌드가 주는 ⚠ 를 읽는다. 특히 스크립트 안의 `<?= ?>` 는 HTML 이스케이프로만 흉내 낸다(값이 낱말 · 숫자면 같다).
6. **로컬에서 끝까지 확인** — 아래 둘 중 하나로 띄운다.
   - 서비스(SpreadsheetApp 등)가 필요 없는 앱: `node "<스킬>/test/serve-sample.mjs" --src <앱>/src`
   - 그 밖의 앱: 앱의 가짜 시트로 시험대를 만든다. `test/serve-sample.mjs` 를 본떠 화면 포트 하나 · 가짜 웹 앱 포트 하나를 띄우고,
     가짜 웹 앱은 POST 에 302 로 답한 뒤 결과를 다른 주소에서 준다(구글과 같게). 빌드는 이 스킬의 `buildPage` 를 그대로 가져다 쓴다.

   띄운 다음 브라우저로 **로그인 → 저장 → 다시 열기**까지 해 본다. 확인할 것은 셋이다.
   - 서버 로그에 「⚠ 쿠키」 · 「⚠ OPTIONS」 가 **없다**.
   - 콘솔 오류가 없다.
   - `script[type="text/x-gas-front"]` 가 남지 않는다.
7. **배포 순서** — 이 차례를 지킨다. 깃허브를 먼저 올리면 화면이 서버에 못 닿는다.
   1. 사용자가 앱스 스크립트에 새 파일을 붙이고 **배포 관리 → 수정 → 새 버전**으로 올린다. 주소가 그대로 유지된다.
   2. curl 로 확인한다. `-X POST` 를 붙이지 말 것 — 302 를 따라간 주소에도 POST 를 보내 411 이 난다.
      ```bash
      curl -sL -H 'Content-Type: text/plain' --data '{"gasFront":1,"fn":"__vars","page":"index","params":{}}' "<…/exec>"
      ```
      `{"ok":true,…}` 이어야 한다. 「스크립트 함수(doPost)를 찾을 수 없습니다」 HTML 이 오면 새 버전이 아직 안 올라간 것이다.
      목록 밖 함수(`"fn":"setupSheets"`)가 「부를 수 없는 함수입니다」 로 막히는 것도 본다.
   3. 깃허브에 푸시한다. Actions 의 「성공」이 아니라 **배포본의 크기 · MD5 를 로컬과 견주어** 확인한다.
   4. 깃허브 주소에서 실제 서버까지 한 바퀴를 브라우저로 확인한다(로그인 화면 → 아무 api 하나).
8. **링크 · QR 바꾸기** — 학생에게 줄 주소를 깃허브 주소로 바꾼다. 예전 `/exec` 링크 · QR 은 계속 막히고,
   예전 주소에서 로그인해 둔 상태는 넘어오지 않는다(한 번 다시 로그인).
   교사용으로 원래 `/exec` 링크를 첫 화면 아래쪽에 「예비 링크」로 남겨 두면 좋다.
9. **기록** — 앱 `CLAUDE.md`(또는 README)에 적는다: 깃허브 화면 주소 · 목록에 새 api 를 더할 때 `gasFrontApi_` 도 고칠 것 ·
   「앱스 스크립트 새 버전 먼저, 그다음 깃허브」 · curl 확인 명령. 이 스킬 폴더의 `LOCAL.md` 에도 한 줄 남기면 다음 앱에서 본보기로 쓴다.

## 함정 (실제로 겪은 것)
- **`credentials: 'omit'` · `text/plain` 을 지우지 말 것.** 쿠키가 실리면 /u/숫자 문제가 돌아오고,
  `application/json` 이면 사전 요청(OPTIONS)이 생기는데 웹 앱이 답하지 못해 막힌다.
- 웹 앱 결과는 302 를 거쳐 오므로 한 번 부르는 데 1~3초 걸린다(google.script.run 과 비슷하다).
  템플릿 값이 있는 페이지는 그 값을 받을 때까지 스크립트가 쉬고, 0.6초가 넘으면 「서버에서 불러오는 중…」,
  실패하면 「다시 시도」 띠가 뜬다.
- 잠재운 스크립트를 깨우는 동안 `DOMContentLoaded` · `load` 기다리기를 대역이 대신 받아 두었다가 불러 준다.
  그래서 `readyState` 확인 없이 `DOMContentLoaded` 만 기다리는 앱도 된다(시험대로 확인).
- 깃허브 화면 주소에는 웹 앱 주소가 그대로 보인다. 누구나 doPost 를 부를 수 있다는 뜻이지만, 원래 웹 앱도 같다.
  그래서 **목록 밖은 거절**이 핵심이다. 이름 끝 `_` 함수는 대역 · 서버 양쪽에서 막는다.
- 앱 화면에 「깃허브에서 열렸는지」 갈래를 새로 만들지 않는다. 대역이 `google.script.run` 자체를 흉내 내므로
  앱은 「앱스 스크립트 안」 이라고 여기고 그대로 돈다.
- **앱 폴더에 개인정보가 있어 앱 폴더를 공개 저장소로 만들 수 없는 앱**(점수 · 실명 · 비밀번호 파일이 함께 있음)은
  앱 폴더 안에 `pages/` 를 따로 두고 **그 폴더만** 깃 저장소로 올린다(화면 한 장 · README · LICENSE · `.nojekyll`).
  빌드 없는 파일이라 Pages 는 브랜치 배포(main / root)다. 빌드 스크립트가 화면에 학생 이름 · 비밀번호가 섞였는지 대조하고 멈추게 한다.
  (2026-12 수행평가 점수 확인 앱에 이렇게 적용했다.)
- 가짜 GAS 에 `ContentService` 가 없으면 doPost 시험이 죽는다 — `createTextOutput(text).setMimeType()` · `getContent()` 만 흉내 내면 된다
  (`test/selftest-lib.mjs` 의 `loadGas` 참고).
- 시험이 `Code.gs` 하나만 읽으면 `GasFront.gs` 가 빠진다. 앱스 스크립트처럼 `.gs` 파일을 모두 이어 붙여 한 이름 공간에서 돌린다.

## 스킬 자체를 고쳤으면
```bash
node "<스킬>/test/selftest.mjs"
node "<스킬>/test/serve-sample.mjs" --slow 900 --fail-vars 1
```
두 번째 명령을 띄운 뒤 `http://127.0.0.1:5540/?who=민` 을 연다. 처음에는 「다시 시도」 띠가 떠야 하고,
누르면 다음 줄이 모두 채워져야 한다: BOOT · 페이지 이름 · 인사 · 합 5 · 실패 문구 · 주소 값 · 차례 a,b,ready · 불러오기 끝.
처음 만들 때(2026-11) 실제 앱의 사본도 같은 길로 확인했다 —
가짜 시트 위에서 `__vars` → 학번 확인 → 로그인 → 자동 저장까지 모두 doPost 로 돌았다.
