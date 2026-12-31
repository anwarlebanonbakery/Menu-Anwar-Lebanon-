/* fullscreen.js — زر ملء الشاشة (إخفاء/إظهار شريط النظام) + منع سكون الشاشة.
   • الزر بقى بند جوّه قائمة الهامبرجر (nav drawer) بأيقونة ونص، مش في الهيدر.
     القايمة بتتبني بـinnerHTML في kiosk-app.js، فالزر بيرجع يتزرع لوحده بعد أي rebuild.
   • على المتصفحات اللي مش بتدعم الـAPI الزر ما بيتعملش خالص.
   • Fullscreen API بيتنادى على <html> بكليك حقيقي (المتصفح بيرفض النداء من غير لمسة مستخدم).
   • ملء الشاشة بيدخل تلقائي ويفضل شغال (Moo, 31 Dec): زر «ابدأ» في شاشة البداية
     بيدخّله على طول (لمسة حقيقية)، وأي تحميل صفحة بعد كده (ريلود/لينك) بيرجّعه
     عند أول لمسة — لأن المتصفح بيطلّع المستند من ملء الشاشة أول ما المستند نفسه
     يتغيّر، ومش بيبعت fullscreenchange في الحالة دي. اللي بيتحفظ في sessionStorage
     هو العكس: علامة إن المستخدم قفله بنفسه (الزرار أو Esc)، وساعتها مايرجعش لوحده.
   • Wake Lock بيتاخد لما الصفحة تبقى ظاهرة، وبيرجع تاني بعد ما المستخدم يرجع للتاب. */
(function () {
  'use strict';
  if (window.__anwarFs) return;
  window.__anwarFs = true;

  var root = document.documentElement;
  var req = root.requestFullscreen || root.webkitRequestFullscreen || root.mozRequestFullScreen || root.msRequestFullscreen;
  var exitFs = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
  function fsEl() { return document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement || null; }

  var ICON_IN = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/></svg>';
  var ICON_OUT = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/></svg>';

  var btn = null;

  function sync() {
    if (!btn) return;
    var on = !!fsEl(), L = LABELS[lang()];
    var lbl = btn.querySelector('.sh-fs-lbl'), ico = btn.querySelector('.sh-fs-ico');
    if (lbl) lbl.textContent = on ? L.on : L.off;
    if (ico) ico.innerHTML = on ? ICON_OUT : ICON_IN;
    btn.classList.toggle('is-fs', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function toggle() {
    try {
      if (fsEl()) { if (exitFs) exitFs.call(document); }
      else { var p = req.call(root); if (p && typeof p.catch === 'function') p.catch(function () {}); }
    } catch (e) {}
  }

  var LABELS = {
    ar: { off: 'ملء الشاشة', on: 'إظهار شريط النظام' },
    en: { off: 'Full screen', on: 'Show system bars' }
  };
  function lang() { return (document.documentElement.lang || 'ar').slice(0, 2) === 'en' ? 'en' : 'ar'; }

  /* ── ملء الشاشة تلقائي، ويفضل شغال مع التنقل بين الصفحات ──
     اللي بيتحفظ في sessionStorage علامة واحدة: إن المستخدم قفله بنفسه. طول ما
     العلامة مش موجودة، الموقع بيرجّع ملء الشاشة عند أول لمسة في أي صفحة جديدة
     (المتصفح بيرفض requestFullscreen من غير لمسة). المستخدم بس هو اللي بيقفله. */
  var OFF_KEY = 'anwarFsOff';
  function isOff() { try { return sessionStorage.getItem(OFF_KEY) === '1'; } catch (e) { return false; } }
  function setOff(v) { try { if (v) sessionStorage.setItem(OFF_KEY, '1'); else sessionStorage.removeItem(OFF_KEY); } catch (e) {} }

  var GESTURES = ['pointerdown', 'touchstart', 'keydown', 'click'];
  var armed = false, tries = 0;

  function requestFs() {
    if (!req) return null;
    try { return req.call(root); } catch (e) { return null; }
  }
  function disarm() {
    if (!armed) return;
    armed = false;
    for (var i = 0; i < GESTURES.length; i++) document.removeEventListener(GESTURES[i], onGesture, true);
  }
  function onGesture() {
    if (!armed) return;
    if (fsEl() || isOff()) { disarm(); return; }
    if (tries >= 5) { disarm(); return; }          /* مش بنلفّ في حلقة لو المتصفح رفض */
    tries++;
    var p = requestFs();
    if (p && typeof p.then === 'function') p.then(disarm, function () {}); else disarm();
  }
  function armRestore() {
    if (armed || !req || !document.fullscreenEnabled) return;
    if (window.top !== window.self) return;        /* جوه أيفريم المناسبات: الشاشة شغل الصفحة الأم */
    if (fsEl() || isOff()) return;
    armed = true; tries = 0;
    for (var i = 0; i < GESTURES.length; i++) document.addEventListener(GESTURES[i], onGesture, true);
  }
  function onFsChange() {
    /* change بيحصل بس لما حد يفتح/يقفل جوه الصفحة — التنقّل بين الصفحات مش بيبعته.
       فقفل هنا = المستخدم قفلها بنفسه: ما نرجّعهاش لوحده تاني. */
    setOff(!fsEl());
    if (fsEl()) disarm();
    sync();
  }

  function build() {
    var list = document.getElementById('navDrawerList');
    if (!list || !req) return;
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'fsToggle';
      btn.className = 'nav-item-btn sh-fs-item';
      btn.innerHTML = '<span class="sh-fs-lbl"></span><span class="sh-fs-ico"></span>';
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        toggle();
      });
    }
    if (btn.parentElement !== list) list.appendChild(btn);
    sync();
  }

  function watch() {
    var list = document.getElementById('navDrawerList');
    if (!list || !window.MutationObserver) return;
    new MutationObserver(function () {
      if (btn && btn.parentElement !== list) { list.appendChild(btn); sync(); }
    }).observe(list, { childList: true });
  }

  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);
  document.addEventListener('MSFullscreenChange', onFsChange);
  if (window.MutationObserver) new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  /* ── منع سكون الشاشة (تابلت المحل) ── */
  var wl = null;
  window.__anwarWakeLock = { get held() { return !!(wl && !wl.released); } };
  function lock() {
    try {
      if (!('wakeLock' in navigator)) return;
      if (document.visibilityState !== 'visible') return;
      if (wl && !wl.released) return;
      var admin = document.getElementById('adminOverlay');
      if (admin && getComputedStyle(admin).display !== 'none') return;
      navigator.wakeLock.request('screen').then(function (sentinel) {
        wl = sentinel;
        sentinel.addEventListener('release', function () { wl = null; });
      }).catch(function () {});
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') lock();
  });
  window.addEventListener('pointerdown', lock, { passive: true });
  window.addEventListener('click', lock, { passive: true });

  function boot() { build(); watch(); lock(); armRestore(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
