/** 시험용 견본 앱 — © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var page = p.page === 'teacher' ? 'teacher' : 'index';
  var t = HtmlService.createTemplateFromFile(page);
  var v = gasFrontVars_(page, p);
  for (var k in v) t[k] = v[k];
  return t.evaluate().setTitle('견본 앱').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function include(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }
function clientBoot_(p) { return { closed: false, who: p.who || '', ver: 7 }; }
function apiHello(name) { return { ok: true, msg: '안녕, ' + name }; }
function apiAdd(a, b) { return a + b; }
function apiFail() { throw new Error('일부러 낸 오류'); }
function apiNothing() { }
function secret_() { return 'secret'; }
function setupSheets() { return 'setup'; }
