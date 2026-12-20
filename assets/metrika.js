// Яндекс Метрика 115230286 с согласием через cookie-плашку.
// Счётчик (включая Вебвизор) загружается только после нажатия «Принять».
// До выбора и после «Отклонить» запросов к Яндексу нет. Выбор хранится в localStorage браузера.
(function () {
  'use strict';

  var COUNTER = 115230286;
  var STORE_KEY = 'sp_cookie_soglasie';
  var TAG_SRC = 'https://mc.yandex.ru/metrika/tag.js';

  // Параметры адреса, которые могут содержать ключ, номер заказа, подпись или почту: в Метрику не передаются.
  var SENSITIVE = /^(inv_?id|key|licen[cs]e|order|order_?id|out_?sum|signature_?value|sig|token|crc|email|e_?mail|mail|shp_.*|pay|payment|code|download|dl|file)$/i;
  var EMAIL_VALUE = /@|%40/i;

  function readChoice() {
    try { return window.localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function saveChoice(value) {
    try { window.localStorage.setItem(STORE_KEY, value); } catch (e) { /* хранилище недоступно: плашка появится снова */ }
  }

  // Адрес без чувствительных параметров (и без них же во фрагменте #...). utm_* и прочие безопасные параметры остаются.
  function cleanUrl(href) {
    var u;
    try { u = new URL(href, location.href); } catch (e) { return ''; }
    var names = [];
    u.searchParams.forEach(function (_, k) { names.push(k); });
    names.forEach(function (k) {
      var vals = u.searchParams.getAll(k);
      if (SENSITIVE.test(k) || vals.some(function (v) { return EMAIL_VALUE.test(v); })) u.searchParams.delete(k);
    });
    if (u.hash && u.hash.length > 1) {
      var h = u.hash.slice(1);
      if (h.indexOf('=') !== -1) {
        var hp = new URLSearchParams(h);
        var hn = [];
        hp.forEach(function (_, k) { hn.push(k); });
        hn.forEach(function (k) {
          if (SENSITIVE.test(k) || hp.getAll(k).some(function (v) { return EMAIL_VALUE.test(v); })) hp.delete(k);
        });
        var rest = hp.toString();
        u.hash = rest ? '#' + rest : '';
      } else if (EMAIL_VALUE.test(h)) {
        u.hash = '';
      }
    }
    return u.toString();
  }

  function cleanReferrer() {
    if (!document.referrer) return '';
    try {
      var r = new URL(document.referrer);
      if (r.origin === location.origin) return cleanUrl(r.href);
      return r.origin + r.pathname; // чужой сайт: только origin и путь, без параметров
    } catch (e) { return ''; }
  }

  // Вебвизор при уходе со страницы отправляет адрес из строки браузера, а не url из init.
  // Поэтому после согласия адрес в строке браузера очищается от чувствительных параметров (history.replaceState),
  // уже после того, как скрипты страницы прочитали InvId/OutSum (metrika.js подключён с defer в конце body).
  function stripSensitiveFromAddressBar() {
    try {
      var clean = cleanUrl(location.href);
      if (clean && clean !== location.href && window.history && history.replaceState) {
        history.replaceState(history.state, '', clean);
      }
    } catch (e) { /* адрес не меняем */ }
  }

  var loaded = false;
  function loadMetrika() {
    if (loaded) return;
    loaded = true;
    stripSensitiveFromAddressBar();
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < e.scripts.length; j++) { if (e.scripts[j].src === r) { return; } }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', TAG_SRC, 'ym');
    window.ym(COUNTER, 'init', {
      clickmap: true,
      trackLinks: true,
      accurateTrackBounce: true,
      webvisor: true,
      url: cleanUrl(location.href),
      referrer: cleanReferrer()
    });
  }

  // Цель «клик по кнопке Купить»: ссылки на оплату (?action=pay). Без согласия ym не определён — ничего не делаем.
  function isBuyLink(a) {
    if (!a || !a.getAttribute) return false;
    var href = a.getAttribute('href') || '';
    return /[?&]action=pay(&|$)/.test(href) && /^\s*Купить/.test(a.textContent || '');
  }
  document.addEventListener('click', function (ev) {
    try {
      if (readChoice() !== 'accepted' || typeof window.ym !== 'function') return;
      var t = ev.target;
      var a = t && t.closest ? t.closest('a') : null;
      if (isBuyLink(a)) window.ym(COUNTER, 'reachGoal', 'click_buy');
    } catch (e) { /* цель не должна мешать переходу к оплате */ }
  }, true);

  function privacyHref() {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      var src = scripts[i].getAttribute('src') || '';
      var m = src.match(/^(.*?)assets\/metrika\.js(?:[?#].*)?$/);
      if (m) return m[1] + 'privacy/';
    }
    return 'privacy/';
  }

  var CSS =
    '.sp-cookie{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:50;' +
    'max-width:560px;margin:0 auto;box-sizing:border-box;padding:12px 14px;border-radius:12px;' +
    'background:#0F1A2C;color:#E8ECF2;border:1px solid rgba(212,175,122,.45);box-shadow:0 8px 28px rgba(0,0,0,.45);' +
    'font:400 13px/1.45 "Manrope",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}' +
    '.sp-cookie[hidden]{display:none}' +
    '.sp-cookie p{margin:0;flex:1 1 260px}' +
    '.sp-cookie a{color:#D4AF7A;text-decoration:underline}' +
    '.sp-cookie-btns{display:flex;gap:8px;flex:0 0 auto}' +
    '.sp-cookie button{font:600 13px/1 "Manrope",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:9px 14px;border-radius:8px;cursor:pointer;border:1px solid rgba(212,175,122,.6)}' +
    '.sp-cookie .sp-cookie-yes{background:#D4AF7A;color:#0B1321;border-color:#D4AF7A}' +
    '.sp-cookie .sp-cookie-no{background:transparent;color:#E8ECF2}' +
    '.sp-cookie button:focus-visible,.sp-cookie a:focus-visible{outline:2px solid #F1D9A7;outline-offset:2px}' +
    '@media (max-width:420px){.sp-cookie{left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));padding:10px 12px;font-size:12px}.sp-cookie-btns{width:100%}.sp-cookie button{flex:1 1 0;padding:10px 12px}}';

  var banner = null;
  function hideBanner() { if (banner) { banner.hidden = true; } }

  function showBanner() {
    if (banner) { banner.hidden = false; return; }
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    banner = document.createElement('div');
    banner.className = 'sp-cookie';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Уведомление о cookie');

    var p = document.createElement('p');
    p.appendChild(document.createTextNode('Сайт использует файлы cookie и Яндекс Метрику (включая Вебвизор) для статистики посещений. Подробнее — в '));
    var a = document.createElement('a');
    a.href = privacyHref();
    a.textContent = 'Политике обработки персональных данных';
    p.appendChild(a);
    p.appendChild(document.createTextNode('.'));

    var btns = document.createElement('div');
    btns.className = 'sp-cookie-btns';
    var yes = document.createElement('button');
    yes.type = 'button';
    yes.className = 'sp-cookie-yes';
    yes.textContent = 'Принять';
    var no = document.createElement('button');
    no.type = 'button';
    no.className = 'sp-cookie-no';
    no.textContent = 'Отклонить';
    btns.appendChild(yes);
    btns.appendChild(no);

    yes.addEventListener('click', function () { saveChoice('accepted'); hideBanner(); loadMetrika(); });
    no.addEventListener('click', function () { saveChoice('declined'); hideBanner(); });

    banner.appendChild(p);
    banner.appendChild(btns);
    document.body.appendChild(banner);
  }

  function start() {
    var choice = readChoice();
    if (choice === 'accepted') { loadMetrika(); return; }
    if (choice === 'declined') return;
    showBanner();
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
