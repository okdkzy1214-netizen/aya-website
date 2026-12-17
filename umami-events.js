/* AYA: extra Umami-events om te zien hoe goed bezoekers de pagina lezen.
   Anoniem, zonder cookies: alleen gebeurtenisnamen, geen persoonsgegevens of formulierinhoud.
   Event names are in Japanese so the shop owner can read the Umami dashboard directly. */
(function () {
  'use strict';
  /* TIJDELIJK: debug-overlay met ?umamidebug */
  if (/umamidebug/.test(location.search)) {
    var box = document.createElement('pre');
    box.id = 'umdbg';
    box.style.cssText = 'position:fixed;left:0;bottom:0;z-index:99999;background:#fff;color:#000;font:12px monospace;max-height:45vh;overflow:auto;margin:0;padding:6px;border:2px solid red;width:60vw';
    document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(box); });
    var of = window.fetch;
    window.fetch = function (u, o) {
      var b = o && o.body ? String(o.body) : '';
      return of.apply(this, arguments).then(function (r) {
        if (/api\/send/.test(String(u))) r.clone().text().then(function (t) {
          var n = ''; try { var j = JSON.parse(b); n = j.type + ' ' + (j.payload.name || j.payload.url); } catch (e) {}
          box.textContent += r.status + ' ' + n + ' -> ' + t.slice(0, 60) + '\n';
        });
        return r;
      });
    };
  }
  var wachtrij = [];
  function stuur(naam, data) {
    if (window.umami && typeof window.umami.track === 'function') window.umami.track(naam, data);
    else wachtrij.push([naam, data]);
  }
  var pogingen = 0, leeg = setInterval(function () {
    if (window.umami && typeof window.umami.track === 'function') {
      while (wachtrij.length) { var e = wachtrij.shift(); window.umami.track(e[0], e[1]); }
      clearInterval(leeg);
    } else if (++pogingen > 30) clearInterval(leeg);
  }, 1000);

  var gezien = {};
  function eenmaal(naam, data) { if (gezien[naam]) return; gezien[naam] = 1; stuur(naam, data); }

  /* 1. Scrolldiepte: 25 / 50 / 75 / 100 %, elk één keer per bezoek */
  var stappen = [25, 50, 75, 100];
  function scrollCheck() {
    var d = document.documentElement, h = d.scrollHeight - 2;
    if (h <= 0) return;
    var pct = (window.scrollY + window.innerHeight) / h * 100;
    for (var i = 0; i < stappen.length; i++) if (pct >= stappen[i]) eenmaal('スクロール ' + stappen[i] + '%');
  }
  var sTimer;
  window.addEventListener('scroll', function () { clearTimeout(sTimer); sTimer = setTimeout(scrollCheck, 250); }, { passive: true });

  /* 2. Secties die echt in beeld waren (minstens 2 seconden, half scherm of meer) */
  var namen = {
    menu: 'メニュー', thee: 'お茶', winkel: 'ウェブショップ', workshops: 'ワークショップ',
    over: '私たちについて', reviews: 'レビュー', instagram: 'Instagram欄', media: 'メディア掲載',
    bezoek: '営業時間・アクセス・問い合わせ'
  };
  if ('IntersectionObserver' in window) {
    var klokjes = {}, drempels = [];
    for (var t = 0; t <= 20; t++) drempels.push(t / 20);
    var io = new IntersectionObserver(function (items) {
      items.forEach(function (it) {
        var id = it.target.id, naam = '見た: ' + namen[id];
        var genoeg = it.isIntersecting && (it.intersectionRect.height >= window.innerHeight * 0.5 || it.intersectionRatio >= 0.6);
        if (genoeg && !klokjes[id] && !gezien[naam]) {
          klokjes[id] = setTimeout(function () { eenmaal(naam); io.unobserve(it.target); }, 2000);
        } else if (!genoeg && klokjes[id]) { clearTimeout(klokjes[id]); klokjes[id] = 0; }
      });
    }, { threshold: drempels });
    Object.keys(namen).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }

  /* 3. Echte leestijd: telt alleen als het tabblad zichtbaar is en er in de laatste 30 s iets gebeurde */
  var actief = Date.now(), seconden = 0, tijden = [10, 30, 60, 120];
  ['scroll', 'pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (e) {
    window.addEventListener(e, function () { actief = Date.now(); }, { passive: true });
  });
  var klok = setInterval(function () {
    if (document.visibilityState !== 'visible' || Date.now() - actief > 30000) return;
    seconden++;
    for (var i = 0; i < tijden.length; i++) if (seconden === tijden[i]) stuur('閲覧 ' + tijden[i] + '秒以上');
    if (seconden >= tijden[tijden.length - 1]) clearInterval(klok);
  }, 1000);

  /* 4. Klikken op de belangrijke knoppen en links */
  function plek(el) {
    var s = el.closest('section[id], header, footer, .info, .order, .hero');
    if (!s) return 'overig';
    if (s.id) return s.id;
    return s.tagName === 'SECTION' ? 'hero' : (s.className.split(' ')[0] || s.tagName.toLowerCase());
  }
  function soort(a) {
    var h = a.getAttribute('href') || '';
    if (a.hasAttribute('data-loc')) return '出張ワークショップ相談';
    if (/wa\.me\//.test(h)) return 'WhatsApp';
    if (/maps\.app\.goo\.gl|google\.[a-z.]+\/maps/.test(h)) return 'Googleマップ';
    if (/instagram\.com/.test(h)) return 'Instagram';
    if (/tiktok\.com/.test(h)) return 'TikTok';
    if (/youtube\.com|youtu\.be/.test(h)) return 'YouTube';
    if (/booking-calendar/.test(h)) return 'ワークショップ予約';
    if (/gift-card/.test(h)) return 'ギフトカード';
    if (/shop\.ayaorigamitea\.nl/.test(h)) return 'ウェブショップ';
    if (/groepsworkshops|group-workshops/.test(h)) return '団体ワークショップ';
    if (/^mailto:/.test(h)) return 'メール';
    if (a.classList.contains('lang')) return '言語切替';
    if (/^https?:\/\//.test(h) && !/ayaorigamitea\.nl/.test(h)) return '外部リンク';
    return '';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var s = soort(a);
    if (s) stuur('クリック: ' + s, { where: plek(a) });
  }, true);

  /* 5. Formulieren (alleen dat er verstuurd is, nooit de inhoud) */
  var vf = document.getElementById('vform');
  if (vf) vf.addEventListener('submit', function () { stuur('送信: ワークショップ依頼'); });
  var cf = document.getElementById('cform');
  if (cf) cf.addEventListener('submit', function () { stuur('送信: お問い合わせ(メール)'); });
  var cw = document.getElementById('cwa');
  if (cw && cf) cw.addEventListener('click', function () {
    var f = cf.elements;
    if (f.voornaam && f.bericht && f.voornaam.value.trim() && f.bericht.value.trim()) stuur('送信: お問い合わせ(WhatsApp)');
  });
})();
