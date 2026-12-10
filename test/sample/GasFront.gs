/**
 * GasFront.gs — 깃허브 화면이 부르는 문 (doPost)
 * © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front
 *
 * 폰 크롬 · 구글 앱에 구글 계정이 여러 개 로그인되어 있으면 웹 앱 주소가 …/macros/u/4/s/… 로 바뀌며
 * 열리지 않는다(구글 쪽 버그). 그래서 같은 화면을 깃허브 Pages 에서 띄우고, 화면은 구글 쿠키 없이
 * 이 doPost 로 서버 함수를 부른다. 화면 쪽 대역(gas-front.js)이 google.script.run 과 똑같이 생겨서
 * 앱의 화면 코드는 한 줄도 고치지 않는다.
 *
 * 이 파일을 앱의 src 에 그대로 넣고 아래 두 곳만 채운다.
 *   ① gasFrontApi_()   — 화면이 google.script.run 으로 부르는 함수 목록 (그 밖은 거절)
 *   ② gasFrontVars_()  — doGet 이 템플릿에 넣는 값(<?!= BOOT ?> 같은 것). 없으면 함수째 지워도 된다.
 *
 * ⚠ 앱에 이미 doPost 가 있으면 이 파일의 doPost 를 지우고, 원래 doPost 맨 앞에서
 *    `if (gasFrontIsMine_(e)) return gasFrontDoPost_(e);` 한 줄로 넘긴다.
 *    (앱스 스크립트는 같은 이름 함수가 둘이면 소리 없이 뒤의 것만 쓴다.)
 * ⚠ 배포 설정은 「실행: 나 · 액세스: 모든 사용자」 여야 한다. 「Google 계정이 있는 모든 사용자」 면
 *    쿠키 없는 요청이 로그인 화면으로 넘어가 깃허브 화면이 서버에 닿지 못한다.
 */

/** ① 화면이 부를 수 있는 함수 — 여기 없는 이름은 doPost 가 거절한다.
 *  함수 안에 두어야 이름을 잘못 적었을 때 doGet 까지 같이 죽지 않는다(이 함수가 불릴 때만 오류).
 *  이름 끝이 _ 인 함수(앱스 스크립트의 비공개 함수)와 doGet · onOpen · 시트 준비 같은 함수는 넣지 않는다. */
function gasFrontApi_() {
  return {
    apiHello: apiHello,
    apiAdd: apiAdd,
    apiFail: apiFail
  };
}

/** ② doGet 이 템플릿에 넣던 값을 그대로 돌려준다 — 깃허브 화면은 이 값을 받아 <?!= 이름 ?> 자리에 넣고 나서 스크립트를 돌린다.
 *  page   : 깃허브 화면을 만들 때 고른 템플릿 이름 (index · teacher …)
 *  params : 깃허브 화면 주소의 ?a=b 값 (e.parameter 와 같은 꼴, 값은 글자)
 *  돌려줄 값은 모두 「글자」 — doGet 에서 t.BOOT = JSON.stringify(...) 했다면 여기서도 JSON.stringify 한 글자를 준다.
 *  doGet 과 이 함수가 같은 값을 만들게 doGet 도 이 함수를 쓰도록 고쳐 두면 어긋날 일이 없다. */
function gasFrontVars_(page, params) {
  return {
    BOOT: JSON.stringify(clientBoot_(params)),
    PAGE: page
  };
}

/** 깃허브 화면에서 온 요청인가 — 원래 doPost 가 있는 앱에서 갈래를 나눌 때 쓴다 */
function gasFrontIsMine_(e) {
  var body = (e && e.postData && e.postData.contents) || '';
  return body.charAt(0) === '{' && body.indexOf('"gasFront":1') >= 0;
}

var GAS_FRONT_MAX_BODY = 200000;

function doPost(e) {
  return gasFrontDoPost_(e);
}

/** 깃허브 화면의 요청 하나를 처리한다 — 답은 언제나 JSON {ok:true, r} / {ok:false, err} */
function gasFrontDoPost_(e) {
  var out;
  try {
    var body = (e && e.postData && e.postData.contents) || '';
    if (body.length > GAS_FRONT_MAX_BODY) throw new Error('보낸 내용이 너무 깁니다.');
    var req = JSON.parse(body);
    if (!req || typeof req !== 'object' || Array.isArray(req)) throw new Error('요청 꼴이 맞지 않습니다.');
    var fn = req.fn;
    if (fn === '__vars') {
      /* 템플릿 값 — gasFrontVars_ 가 없는 앱이면 빈 값 */
      var params = (req.params && typeof req.params === 'object' && !Array.isArray(req.params)) ? req.params : {};
      var vars = (typeof gasFrontVars_ === 'function') ? gasFrontVars_(String(req.page || ''), params) : {};
      out = { ok: true, r: vars || {} };
    } else {
      var api = gasFrontApi_();
      if (typeof fn !== 'string' || /_$/.test(fn) || !Object.prototype.hasOwnProperty.call(api, fn) ||
          typeof api[fn] !== 'function') {
        throw new Error('부를 수 없는 함수입니다: ' + String(fn).slice(0, 40));
      }
      var args = Array.isArray(req.args) ? req.args : [];
      out = { ok: true, r: api[fn].apply(null, args) };
    }
  } catch (err) {
    out = { ok: false, err: String((err && err.message) || err).slice(0, 300) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
