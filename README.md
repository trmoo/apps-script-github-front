# apps-script-github-front

**한국어** · [English](README.en.md)

**구글 계정이 여러 개 로그인된 폰에서 앱스 스크립트 웹 앱이 안 열리는 문제를 푸는 클로드 코드 스킬**

> © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 쓰셔도 됩니다 ([LICENSE](LICENSE))

---

## 이런 일을 겪으셨다면

앱스 스크립트로 만든 웹 앱(학습지 · 설문 · 자리 배정 · 점수 확인 …)을 QR 로 나눠 주었는데,
몇몇 학생이 이렇게 말합니다.

> "선생님, 저는 안 열려요. 「파일을 열 수 없습니다」 라고 떠요."

그 학생 폰의 주소창을 보면 주소가 이렇게 바뀌어 있습니다.

```
https://script.google.com/macros/s/AKfy…/exec          ← 나눠 준 주소
https://script.google.com/macros/u/4/s/AKfy…/exec      ← 학생 폰에서 바뀐 주소
```

**폰의 크롬 · 구글 앱에 구글 계정이 둘 이상 로그인되어 있으면** 생기는 구글 쪽 버그입니다.
배포 설정을 「모든 사용자」 로 바꿔도, 앱 코드를 고쳐도 피할 수 없습니다.
학생 폰은 개인 계정 · 학교 계정 · 부모님 계정이 함께 로그인된 경우가 많아서 반에서 여럿이 막힙니다.

## 이렇게 풉니다

```
 학생 폰 ──(1) 화면을 연다──▶  깃허브 Pages  (https://아이디.github.io/…)
    │                         앱스 스크립트와 같은 화면 한 장
    │
    └──(2) 구글 쿠키 없이 POST──▶  앱스 스크립트 웹 앱의 doPost
                                    (시트 읽기 · 쓰기는 그대로 앱스 스크립트가)
```

1. 같은 화면을 **깃허브 Pages** 에서 띄웁니다. 깃허브 주소는 구글 계정과 상관이 없어 어느 폰에서나 열립니다.
2. 화면이 서버를 부를 때는 **구글 쿠키를 싣지 않고**(`credentials: 'omit'`) 웹 앱의 `doPost` 를 부릅니다.
   쿠키가 없으니 구글이 주소를 `/u/4/` 로 바꿀 일이 없습니다.
3. 화면 코드의 `google.script.run.withSuccessHandler(…).내함수(…)` 는 **한 줄도 고치지 않습니다.**
   깃허브 화면에 들어가는 작은 대역(`gas-front.js`)이 `google.script.run` 과 똑같이 생겨서 그대로 돕니다.

이 일을 클로드 코드가 순서대로 하도록 정리해 둔 것이 이 스킬입니다.
점검 도구가 「화면이 부르는 서버 함수 목록」 을 뽑아 주고, 빌드 도구가 깃허브용 화면 한 장을 만들어 줍니다.

## 먼저 확인하세요 — 이 방법이 맞는 앱인가

| 확인할 것 | 맞아야 하는 값 |
|---|---|
| 웹 앱 배포 설정 | **실행: 나 · 액세스: 모든 사용자** (「Google 계정이 있는 모든 사용자」 면 안 됩니다) |
| 학교 계정(Workspace)으로 배포했다면 | 관리자 정책이 「모든 사용자」(익명) 액세스를 허용해야 합니다 |
| 사용자를 어떻게 알아보나 | 학번 · 비밀번호처럼 **앱이 스스로 로그인**을 받아야 합니다. `Session.getActiveUser()` 로 구글 계정을 알아보는 앱은 안 됩니다 |
| 화면이 쓰는 기능 | `google.script.run` · `google.script.url.getLocation` 까지. 폼 요소를 통째로 넘기는 파일 올리기, `google.script.host` · `history` 는 안 됩니다 |
| 템플릿 | `<?!= include('x') ?>` · `<?!= 이름 ?>` · `<?= 이름 ?>` 까지. `<? if … ?>` 같은 코드 스크립틀릿은 안 됩니다 |

## 준비물

- [클로드 코드(Claude Code)](https://claude.com/claude-code) — 데스크톱 앱 · 터미널 어느 쪽이든 됩니다
- [Node.js](https://nodejs.org/) 18 이상
- 깃허브 계정(깃허브 Pages 에 화면을 올립니다)
- 앱스 스크립트 파일이 들어 있는 앱 폴더 — `Code.gs` · `index.html` 같은 파일이 한 폴더(보통 `src/`)에 있으면 됩니다.
  편집기에만 있다면 [clasp](https://github.com/google/clasp) 로 받거나, 파일마다 복사해 폴더에 저장해 두세요.

## 설치

클로드 코드는 `~/.claude/skills/<스킬 이름>/SKILL.md` 를 사용자 스킬로 읽습니다.
(윈도우라면 `%USERPROFILE%\.claude\skills\…` — 내 사용자 폴더 안의 `.claude` 폴더)

**방법 1 — git 으로 바로 받기** (가장 간단합니다)

```bash
git clone https://github.com/trmoo/apps-script-github-front.git ~/.claude/skills/apps-script-github-front
```

윈도우 파워셸이라면

```powershell
git clone https://github.com/trmoo/apps-script-github-front.git "$HOME\.claude\skills\apps-script-github-front"
```

새 버전이 나오면 그 폴더에서 `git pull` 하시면 됩니다.

**방법 2 — ZIP 으로 받기**

1. 이 페이지 위쪽 초록색 **Code → Download ZIP** 으로 받아 아무 곳에나 풉니다.
2. 푼 폴더에서 설치 스크립트를 돌립니다.
   ```bash
   node tools/install.mjs
   ```
   `~/.claude/skills/apps-script-github-front` 로 복사됩니다. 폴더 이름은 꼭 `apps-script-github-front` 여야 합니다.

**설치 확인** — 클로드 코드를 새로 열고(새 대화) 스킬 목록에 `apps-script-github-front` 가 보이면 됩니다.
스킬이 제대로 도는지는 아래 명령으로 시험할 수 있습니다.

```bash
node ~/.claude/skills/apps-script-github-front/test/selftest.mjs
```

맨 끝에 `✓ apps-script-github-front 자체 시험 23/23` 가 나오면 됩니다.

## 쓰는 법

앱 폴더를 연 클로드 코드에 이렇게 말하면 됩니다.

> 이 앱스 스크립트 웹 앱이 학생 폰에서 /u/4 로 바뀌면서 안 열려. 깃허브 화면으로 바꿔 줘.

또는 「계정이 여러 개인 폰에서 안 열려」, 「apps-script-github-front 스킬로 해 줘」 처럼 말해도 됩니다.
클로드 코드가 [SKILL.md](SKILL.md) 의 순서대로 진행합니다.

1. 이 방법이 맞는 앱인지 가린다(위 표)
2. 앱에 `GasFront.gs` 를 넣는다 — 깃허브 화면이 부르는 문(`doPost`)
3. 점검 도구로 **화면이 부르는 서버 함수 목록**을 뽑아 채운다(목록 밖 함수는 거절)
4. 빌드 도구로 깃허브용 화면 한 장을 만든다
5. 내 컴퓨터에서 가짜 웹 앱으로 끝까지 돌려 본다
6. **선생님이** 앱스 스크립트에 새 파일을 붙이고 배포한다 → curl 로 확인 → 깃허브에 올린다
7. 학생에게 줄 주소 · QR 을 깃허브 주소로 바꾼다

### ⚠ 꼭 지켜 주세요 — 배포 순서

1. **앱스 스크립트를 먼저**: 편집기에 `GasFront.gs` 를 붙이고 **배포 관리 → 수정(연필) → 버전: 새 버전 → 배포**.
   「새 배포」 를 누르면 주소가 바뀌니, 반드시 기존 배포를 **수정**합니다.
2. **그다음 깃허브**: 앱스 스크립트에 `doPost` 가 아직 없는데 깃허브 화면을 먼저 올리면, 화면이 서버에 닿지 못합니다.
3. 예전 `/exec` 주소의 QR 은 계속 막히니 **QR 도 새로 만들어** 나눠 줍니다.

### 도구만 따로 쓰기

클로드 코드 없이도 도구는 돌아갑니다.

```bash
# 화면이 부르는 서버 함수 목록과 배포 설정 점검
node <스킬>/tools/check-gas-front.mjs --src <앱>/src

# 깃허브용 화면 한 장 만들기
node <스킬>/tools/build-gas-front.mjs --src <앱>/src --page index \
  --exec https://script.google.com/macros/s/<배포 ID>/exec \
  --out <앱>/dist/site/app/index.html --title "앱 제목" --noindex

# 구글처럼 302 로 답하는 가짜 웹 앱으로 브라우저 시험 (http://127.0.0.1:5540/)
node <스킬>/test/serve-sample.mjs --src <앱>/src
```

## 한계 · 알아 두실 것

- **한 번 부르는 데 1~3초** 걸립니다(구글이 302 로 돌려 답하기 때문). `google.script.run` 과 비슷한 속도입니다.
- 깃허브 화면 소스에 웹 앱 주소가 보입니다. 누구나 `doPost` 를 부를 수 있다는 뜻이지만 원래 웹 앱 주소도 같습니다.
  그래서 **목록에 넣은 함수만** 부를 수 있게 막아 두었습니다. 시트 준비 · 초기화 같은 함수는 목록에 넣지 마세요.
- 예전 주소로 로그인해 둔 상태(브라우저 저장소)는 깃허브 주소로 넘어오지 않습니다. 학생이 한 번 다시 로그인합니다.
- 구글이 이 버그를 고치면 이 스킬이 필요 없어집니다. 그래도 깃허브 화면은 그대로 동작합니다.
- 학생 개인정보가 들어 있는 앱 폴더는 공개 저장소로 만들지 마세요. 화면 한 장만 따로 담는 `pages/` 폴더를 저장소로 올리는 방법을 SKILL.md 「함정」 에 적어 두었습니다.

## 파일 구성

| 파일 | 하는 일 |
|---|---|
| `SKILL.md` | 클로드 코드가 읽는 작업 순서 · 함정 |
| `files/GasFront.gs` | 앱에 넣는 서버 조각(`doPost` · 함수 목록 · 템플릿 값) |
| `files/gas-front.js` | 깃허브 화면에 들어가는 `google.script.run` 대역 |
| `tools/check-gas-front.mjs` | 점검 — 함수 목록 · 템플릿 값 · 배포 설정 |
| `tools/build-gas-front.mjs` | 템플릿 → 깃허브용 HTML 한 장 |
| `tools/install.mjs` | 스킬 폴더로 설치 · 갱신 |
| `test/selftest.mjs` | 자체 시험 |
| `test/serve-sample.mjs` · `test/sample/` | 브라우저 시험대와 견본 앱 |

**내 학교 메모 남기기** — 설치한 스킬 폴더에 `LOCAL.md` 를 만들어 「이 방법을 적용한 내 앱 · 그 앱만의 주의점」 을 적어 두면,
클로드 코드가 다음 앱에 적용할 때 먼저 읽고 본보기로 씁니다. `git pull` · 설치 스크립트는 이 파일을 건드리지 않습니다.

## 저작권

© 2026 티쳐무 · 모든 권리 보유.
학교 수업 · 업무에는 자유롭게 쓰셔도 됩니다. `GasFront.gs` · `gas-front.js` 를 선생님 앱에 넣어 공개 저장소에 올리셔도 됩니다
(머리 주석의 저작권 줄과 원본 주소는 남겨 주세요).
스킬 자체의 재배포 · 상업적 이용은 먼저 문의해 주세요. 오픈소스 라이선스는 붙이지 않았습니다. 자세한 것은 [LICENSE](LICENSE).

문의 · 오류 알림: [Issues](https://github.com/trmoo/apps-script-github-front/issues)
