/*! gas-front.js — 깃허브 화면에서 google.script.run 을 그대로 쓰게 하는 대역 · © 2026 티쳐무 · 모든 권리 보유 · 학교 수업·업무에는 자유롭게 (LICENSE) · https://github.com/trmoo/apps-script-github-front */
/*
 * 앱스 스크립트 웹 앱의 화면을 깃허브 Pages 에서 띄울 때 쓴다(build-gas-front.mjs 가 페이지 맨 앞에 끼워 넣는다).
 * 화면 코드가 부르는 google.script.run.withSuccessHandler(…).apiX(…) 를 웹 앱의 doPost 로 보낸다.
 *
 *   window.GAS_FRONT = { exec: '…/exec', page: 'index', deferred: true|false }
 *
 * ⚠ credentials: 'omit' 을 지우지 말 것 — 구글 쿠키가 실려 가면 「계정이 여러 개인 폰」 에서
 *   주소가 …/u/숫자/… 로 바뀌는 문제가 그대로 돌아온다. 이 대역을 만든 까닭이 그것이다.
 * ⚠ Content-Type 을 text/plain 으로 둔다 — application/json 이면 사전 요청(OPTIONS)이 생기는데
 *   앱스 스크립트 웹 앱은 그것에 답하지 못해 막힌다.
 *
 * deferred: 템플릿 값(doGet 이 t.BOOT = … 로 넣던 것)이 있는 페이지는 빌드가 스크립트를 모두 「잠재워」 두고,
 *   이 파일이 doPost 에서 값을 받아 채운 뒤 원래 차례대로 깨워 돌린다. 그동안 DOMContentLoaded · load
 *   기다리기를 대신 받아 두었다가 다 돌린 뒤 불러 준다 — 앱 코드는 고치지 않는다.
 */
(function () {
  'use strict';
  var CFG = window.GAS_FRONT || {};
  var EXEC = String(CFG.exec || '');
  if (!EXEC) { console.error('gas-front: GAS_FRONT.exec 가 비어 있습니다.'); return; }

  /* ── 서버에 보내기 ─────────────────────────────────────── */
  function post(payload) {
    return fetch(EXEC, {
      method: 'POST',
      credentials: 'omit',            // 구글 쿠키를 싣지 않는다 (지우지 말 것)
      redirect: 'follow',             // 구글은 302 로 script.googleusercontent.com 에서 답을 준다
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) throw new Error('서버 응답 HTTP ' + res.status);
      return res.text();
    }, function () {
      throw new Error('서버에 연결하지 못했습니다. (인터넷 연결, 또는 웹 앱의 액세스가 「모든 사용자」 인지 확인)');
    }).then(function (txt) {
      var o;
      try { o = JSON.parse(txt); } catch (e) {
        throw new Error('웹 앱이 JSON 대신 화면을 돌려주었습니다 — doPost 가 든 새 버전으로 배포했는지 확인해 주세요.');
      }
      if (!o || o.ok !== true) throw new Error((o && o.err) || '서버가 요청을 처리하지 못했습니다.');
      return o.r;
    });
  }

  function checkArg(a) {
    if (typeof HTMLFormElement !== 'undefined' && a instanceof HTMLFormElement) {
      throw new Error('깃허브 화면에서는 폼 요소를 그대로 보낼 수 없습니다 — 값을 꺼내 객체로 보내 주세요.');
    }
  }

  /* ── google.script.run 대역 ─────────────────────────────── *
   * 진짜와 같게: google.script.run 을 읽을 때마다 새 실행기를 주고, withSuccessHandler 등은
   * 그 실행기를 고쳐 같은 실행기를 돌려준다. 처리기는 함수를 부르는 순간의 것이 쓰인다.        */
  function newRunner() {
    var st = { ok: null, fail: null, user: undefined };
    var runner;
    var methods = {
      withSuccessHandler: function (f) { st.ok = f; return runner; },
      withFailureHandler: function (f) { st.fail = f; return runner; },
      withUserObject: function (u) { st.user = u; return runner; }
    };
    runner = new Proxy({}, {
      get: function (t, name) {
        if (typeof name !== 'string') return undefined;
        if (Object.prototype.hasOwnProperty.call(methods, name)) return methods[name];
        if (name === 'then' || name === 'toJSON' || name === 'constructor') return undefined; // await 등에 걸리지 않게
        return function () {
          var args = Array.prototype.slice.call(arguments);
          args.forEach(checkArg);
          var ok = st.ok, fail = st.fail, user = st.user;
          post({ gasFront: 1, fn: name, args: args }).then(function (r) {
            if (ok) ok(r, user);
          }, function (err) {
            if (fail) fail(err, user);
            else console.error('google.script.run.' + name + ' 실패: ' + err.message);
          });
        };
      }
    });
    return runner;
  }

  /* google.script.url.getLocation — 깃허브 화면에서는 이 페이지 주소 그대로 */
  function getLocation(cb) {
    var parameter = {}, parameters = {};
    new URLSearchParams(location.search).forEach(function (v, k) {
      if (!(k in parameter)) parameter[k] = v;
      (parameters[k] = parameters[k] || []).push(v);
    });
    var loc = { hash: location.hash.replace(/^#/, ''), parameter: parameter, parameters: parameters };
    setTimeout(function () { cb(loc); }, 0);
  }

  var g = window.google = window.google || {};
  if (g.script && g.script.run) return;          // 앱스 스크립트 안에서 열렸으면 손대지 않는다
  g.script = {};
  Object.defineProperty(g.script, 'run', { get: newRunner, enumerable: true });
  g.script.url = { getLocation: getLocation };
  window.GAS_FRONT.call = function (fn, args) { return post({ gasFront: 1, fn: fn, args: args || [] }); };

  if (!CFG.deferred) return;

  /* ── 템플릿 값 받아 채우고 스크립트 깨우기 ────────────────── */
  var TOK = /__GASFRONT_(RAW|ESC)_([A-Za-z_$][\w$]*)__/g;
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function fill(text, vars, inHtml) {
    return text.replace(TOK, function (all, kind, name) {
      var v = Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : '';
      v = v == null ? '' : String(v);
      return (kind === 'ESC' && !inHtml) ? esc(v) : v;    // HTML 글자 마디에는 글자 그대로 넣으면 이스케이프와 같다
    });
  }

  function params() {
    var o = {};
    new URLSearchParams(location.search).forEach(function (v, k) { if (!(k in o)) o[k] = v; });
    return o;
  }

  var bar = null;
  function notice(msg, retry) {
    if (!document.body) return;
    if (!bar) {
      bar = document.createElement('div');
      bar.setAttribute('role', 'status');
      bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:2147483647;padding:12px 16px;' +
        'background:#1f2937;color:#fff;font:600 16px/1.4 system-ui,sans-serif;text-align:center';
      document.body.appendChild(bar);
    }
    bar.textContent = msg + ' ';
    if (retry) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = '다시 시도';
      b.style.cssText = 'margin-left:8px;padding:6px 14px;font:inherit;border-radius:8px;border:0;cursor:pointer';
      b.onclick = retry;
      bar.appendChild(b);
    }
  }
  function clearNotice() { if (bar) { bar.remove(); bar = null; } }

  function domReady() {
    return new Promise(function (res) {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { res(); });
      else res();
    });
  }

  function loadVars() {
    return post({ gasFront: 1, fn: '__vars', page: String(CFG.page || ''), params: params() });
  }

  function fillHtml(vars) {
    /* 스크립트 밖(제목 · 글자 · 속성)에 남은 템플릿 값 자리 */
    var all = document.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.tagName === 'SCRIPT') continue;
      for (var j = 0; j < el.attributes.length; j++) {
        var at = el.attributes[j];
        if (at.value.indexOf('__GASFRONT_') >= 0) el.setAttribute(at.name, fill(at.value, vars, true));
      }
      for (var c = el.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3 && c.nodeValue.indexOf('__GASFRONT_') >= 0) c.nodeValue = fill(c.nodeValue, vars, true);
      }
    }
  }

  function wake(vars) {
    var sleepers = Array.prototype.slice.call(document.querySelectorAll('script[type="text/x-gas-front"]'));
    var queued = [];
    var docAdd = document.addEventListener, winAdd = window.addEventListener;
    var onloadBefore = window.onload;
    /* 깨우는 동안 「문서가 다 읽히면 / 다 실리면」 기다리기를 대신 받아 둔다 */
    document.addEventListener = function (type, f, o) {
      if (type === 'DOMContentLoaded') { queued.push({ type: type, f: f }); return; }
      return docAdd.call(document, type, f, o);
    };
    window.addEventListener = function (type, f, o) {
      if (type === 'DOMContentLoaded' || type === 'load') { queued.push({ type: type, f: f }); return; }
      return winAdd.call(window, type, f, o);
    };
    function finish() {
      document.addEventListener = docAdd;
      window.addEventListener = winAdd;
      queued.forEach(function (q) {
        if (q.type === 'load' && document.readyState !== 'complete') { winAdd.call(window, 'load', q.f); return; }
        setTimeout(function () {
          var ev = new Event(q.type);
          if (typeof q.f === 'function') q.f.call(q.type === 'load' ? window : document, ev);
          else if (q.f && typeof q.f.handleEvent === 'function') q.f.handleEvent(ev);
        }, 0);
      });
      if (window.onload !== onloadBefore && typeof window.onload === 'function' && document.readyState === 'complete') {
        var f = window.onload;
        setTimeout(function () { f.call(window, new Event('load')); }, 0);
      }
    }
    var i = 0;
    (function next() {
      if (i >= sleepers.length) { finish(); return; }
      var old = sleepers[i++];
      var attrs = {};
      try { attrs = JSON.parse(old.getAttribute('data-gf') || '{}'); } catch (e) { attrs = {}; }
      var s = document.createElement('script');
      Object.keys(attrs).forEach(function (k) { s.setAttribute(k, attrs[k]); });
      if (attrs.src) {
        s.onload = s.onerror = function () { next(); };
        s.async = false;
        old.parentNode.replaceChild(s, old);
      } else {
        s.text = fill(old.text, vars, false);
        old.parentNode.replaceChild(s, old);   // 글자 스크립트는 넣는 순간 돈다
        next();
      }
    })();
  }

  var varsP = loadVars();
  function start() {
    var slow = setTimeout(function () { notice('서버에서 불러오는 중…'); }, 600);
    Promise.all([varsP, domReady()]).then(function (r) {
      clearTimeout(slow);
      clearNotice();
      var vars = (r[0] && typeof r[0] === 'object') ? r[0] : {};
      fillHtml(vars);
      wake(vars);
    }, function (err) {
      clearTimeout(slow);
      domReady().then(function () {
        notice(err.message, function () { clearNotice(); varsP = loadVars(); start(); });
      });
    });
  }
  start();
})();
