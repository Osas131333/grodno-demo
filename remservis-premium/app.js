/* Ремсервис — меню ремонта, смета по прайсу, запись (заявка уходит с телефона клиента: SMS / Viber / Telegram).
   Сайт ничего не отправляет сам и ничего не хранит. */
(function () {
  'use strict';
  var RS = window.RS || { items: {}, systems: [], hours: null };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  var WD_ACC = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
  var MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

  /* ---------- время в Минске ---------- */
  function minskNow() {
    var o = {};
    try {
      new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Minsk', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
        .formatToParts(new Date()).forEach(function (p) { o[p.type] = p.value; });
    } catch (e) {
      var d = new Date(Date.now() + 3 * 3600e3);
      o = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
    }
    var day = new Date(Date.UTC(+o.year, +o.month - 1, +o.day));
    return { day: day, min: (+o.hour % 24) * 60 + +o.minute };
  }
  var toMin = function (t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; };
  var addDays = function (d, n) { return new Date(d.getTime() + n * 864e5); };
  var hoursOf = function (d) { var h = RS.hours && RS.hours[KEYS[d.getUTCDay()]]; return Array.isArray(h) ? h : null; };

  /* ---------- открыто сейчас ---------- */
  function status() {
    if (!RS.hours) return;
    var now = minskNow();
    var today = hoursOf(now.day);
    var text, open = false;
    if (today && now.min >= toMin(today[0]) && now.min < toMin(today[1])) {
      open = true; text = 'Открыто до ' + today[1];
    } else {
      for (var i = 0; i < 8; i++) {
        var d = addDays(now.day, i), h = hoursOf(d);
        if (!h || (i === 0 && now.min >= toMin(h[0]))) continue;
        text = 'Закрыто · откроется ' + (i === 0 ? 'в ' : i === 1 ? 'завтра в ' : WD_ACC[d.getUTCDay()] + ' в ') + h[0];
        break;
      }
    }
    $$('[data-status]').forEach(function (el) {
      el.hidden = false; el.classList.toggle('is-open', open);
      el.querySelector('span').textContent = text || '';
    });
    var key = KEYS[now.day.getUTCDay()];
    $$('[data-hours] li').forEach(function (li) { li.classList.toggle('is-today', li.getAttribute('data-days').split(' ').indexOf(key) >= 0); });
  }
  status();
  setInterval(status, 60e3);

  /* ---------- выбор работ ---------- */
  var picked = [];
  var fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); };
  function toggle(id, on) {
    var i = picked.indexOf(id);
    if (on === undefined) on = i < 0;
    if (on && i < 0) picked.push(id);
    if (!on && i >= 0) picked.splice(i, 1);
    paint();
  }
  function sum() {
    var s = 0, from = false, priced = 0, free = 0;
    picked.forEach(function (id) {
      var it = RS.items[id];
      if (it.price) { s += it.price; priced++; if (it.from || it.unit) from = true; } else free++;
    });
    return { s: s, from: from, priced: priced, free: free };
  }
  function paint() {
    $$('[data-pick]').forEach(function (b) { b.setAttribute('aria-pressed', picked.indexOf(b.getAttribute('data-pick')) >= 0 ? 'true' : 'false'); });
    var sys = {};
    picked.forEach(function (id) { sys[RS.items[id].sys] = 1; });
    $$('.cfg__tab, .pin').forEach(function (el) { el.classList.toggle('has-pick', !!sys[el.getAttribute('data-sys')]); });
    var t = sum(), n = picked.length;
    var cnt = $('[data-cart-count]');
    if (cnt) cnt.textContent = n ? n + ' ' + plural(n, 'работа', 'работы', 'работ') : 'пока пусто';
    var list = $('[data-cart-list]');
    if (list) {
      list.innerHTML = '';
      picked.forEach(function (id) {
        var it = RS.items[id], li = document.createElement('li');
        var nm = document.createElement('span'); nm.textContent = it.name; li.appendChild(nm);
        if (it.label) { var b = document.createElement('b'); b.textContent = it.label; li.appendChild(b); }
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Убрать: ' + it.name);
        x.addEventListener('click', function () { toggle(id, false); });
        li.appendChild(x); list.appendChild(li);
      });
    }
    var sm = $('[data-cart-sum]');
    if (sm) { sm.hidden = !t.priced; sm.querySelector('b').textContent = (t.from ? 'от ' : '') + fmt(t.s) + ' руб.'; }
    var note = $('[data-cart-note]');
    if (note) note.hidden = !t.free || !t.priced;
    var dc = $('[data-dock-count]');
    if (dc) { dc.hidden = !n; dc.textContent = n; }
    // запись: выбранные работы чипами
    var box = $('[data-bk-picked]');
    if (box) {
      box.innerHTML = '';
      if (!n) { var p = document.createElement('p'); p.className = 'bk__empty'; p.textContent = 'Выберите работу из списка.'; box.appendChild(p); }
      picked.forEach(function (id) {
        var it = RS.items[id], c = document.createElement('span'); c.className = 'bk__chip';
        c.appendChild(document.createTextNode(it.name));
        if (it.label) { var s = document.createElement('small'); s.textContent = it.label; c.appendChild(s); }
        var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Убрать: ' + it.name);
        x.addEventListener('click', function () { toggle(id, false); });
        c.appendChild(x); box.appendChild(c);
      });
    }
  }
  function plural(n, a, b, c) { var m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c; }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pick]');
    if (b) { toggle(b.getAttribute('data-pick')); }
    var g = e.target.closest && e.target.closest('[data-pick-go]');
    if (g) toggle(g.getAttribute('data-pick-go'), true);
  });

  /* ---------- узлы на схеме ---------- */
  function select(id, focusPanel) {
    $$('.cfg__tab').forEach(function (t) { t.setAttribute('aria-selected', t.getAttribute('data-sys') === id ? 'true' : 'false'); });
    $$('[data-sys-panel]').forEach(function (p) { p.hidden = p.getAttribute('data-sys-panel') !== id; });
    $$('.part').forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-part') === id); });
    $$('.pin').forEach(function (p) { p.classList.toggle('is-on', p.getAttribute('data-sys') === id); });
    var tab = $('#tab-' + id);
    if (tab && tab.parentNode.scrollWidth > tab.parentNode.clientWidth) tab.parentNode.scrollTo({ left: tab.offsetLeft - 20, behavior: 'smooth' });
    if (focusPanel && window.innerWidth < 980) { var p = $('#sys-' + id); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }
  if (RS.systems.length) {
    select(RS.systems[0]);
    $$('.cfg__tab').forEach(function (t, i, all) {
      t.addEventListener('click', function () { select(t.getAttribute('data-sys'), true); });
      t.addEventListener('keydown', function (e) {
        var k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!k) return;
        var n = all[(i + k + all.length) % all.length]; n.focus(); select(n.getAttribute('data-sys'));
      });
    });
    $$('.pin').forEach(function (p) { p.addEventListener('click', function () { select(p.getAttribute('data-sys'), true); }); });
  }

  /* ---------- запись ---------- */
  /* ---------- окно записи поверх сайта ---------- */
  var dlg = $('#booking');
  function openBooking() {
    if (!dlg) return;
    if (dlg.open) return;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    document.body.classList.add('bkm-open');
    dlg.scrollTop = 0;
  }
  function closeBooking() {
    if (!dlg) return;
    if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); document.body.classList.remove('bkm-open'); }
  }
  if (dlg) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href="#booking"]');
      if (!a) return;
      e.preventDefault();
      openBooking();
    });
    dlg.addEventListener('close', function () { document.body.classList.remove('bkm-open'); });
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg || (e.target.closest && e.target.closest('[data-bkm-close]'))) closeBooking();
    });
    if (location.hash === '#booking') openBooking();
  }

  var form = $('[data-bk]');
  if (form) {
    var ticket = $('[data-bk-ticket]'), err = $('.bk__err', form);
    var daysBox = $('[data-bk-days]'), slotsBox = $('[data-bk-slots]'), hint = $('[data-bk-hint]');
    var chosen = { day: null, time: null };
    var add = $('[data-bk-add]');
    if (add) add.addEventListener('change', function () { if (add.value) toggle(add.value, true); add.value = ''; });

    function slotsFor(d) {
      var h = hoursOf(d); if (!h) return [];
      var now = minskNow(), out = [];
      var isToday = d.getTime() === now.day.getTime();
      for (var m = toMin(h[0]); m <= toMin(h[1]) - 60; m += 60) {
        if (isToday && m < now.min + 45) continue;
        out.push(('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2));
      }
      return out;
    }
    function drawSlots() {
      slotsBox.innerHTML = '';
      var list = chosen.day ? slotsFor(chosen.day) : [];
      list.forEach(function (t) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'slot'; b.textContent = t;
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', chosen.time === t ? 'true' : 'false');
        b.addEventListener('click', function () { chosen.time = chosen.time === t ? null : t; drawSlots(); });
        slotsBox.appendChild(b);
      });
      hint.textContent = 'Это желаемое время, а не бронь.';
    }
    function drawDays() {
      daysBox.innerHTML = '';
      var start = minskNow().day;
      for (var i = 0; i < 10; i++) {
        (function (d) {
          var ok = slotsFor(d).length > 0;
          var b = document.createElement('button'); b.type = 'button'; b.className = 'day'; b.disabled = !ok;
          b.setAttribute('role', 'radio');
          b.setAttribute('aria-label', (i === 0 ? 'Сегодня, ' : i === 1 ? 'Завтра, ' : '') + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (ok ? '' : ', выходной или время вышло'));
          b.innerHTML = '<small>' + (i === 0 ? 'сег' : i === 1 ? 'зав' : WD[d.getUTCDay()]) + '</small><b>' + d.getUTCDate() + '</b>';
          if (!chosen.day && ok) chosen.day = d;
          b.setAttribute('aria-checked', chosen.day && chosen.day.getTime() === d.getTime() ? 'true' : 'false');
          b.addEventListener('click', function () { chosen.day = d; chosen.time = null; drawDays(); drawSlots(); });
          daysBox.appendChild(b);
        })(addDays(start, i));
      }
    }
    if (RS.hours) { drawDays(); drawSlots(); } else { daysBox.closest('.bk__step').hidden = true; }

    var REPLY = { call: 'позвоните мне', viber: 'напишите в Viber', telegram: 'напишите в Telegram' };
    function compose() {
      var v = function (n) { var el = form.elements[n]; return el ? String(el.value || '').trim() : ''; };
      var lines = ['Здравствуйте! Хочу записаться' + (RS.name ? ' в ' + RS.name : '') + '.'];
      if (picked.length) lines.push('Работы: ' + picked.map(function (id) { var it = RS.items[id]; return it.name + (it.label ? ' (' + it.label + ')' : ''); }).join('; '));
      var car = [v('type'), v('car')].filter(Boolean).join(', ');
      if (car) lines.push('Авто: ' + car);
      if (chosen.day) {
        var d = chosen.day;
        lines.push('Когда: ' + WD[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (chosen.time ? ', ' + chosen.time : ', время любое'));
      }
      if (v('name')) lines.push('Имя: ' + v('name'));
      if (v('phone')) lines.push('Телефон: ' + fmtTel(v('phone')));
      lines.push('Связь: ' + (REPLY[v('reply')] || REPLY.call));
      if (v('note')) lines.push('Комментарий: ' + v('note'));
      return lines.join('\n');
    }
    // +375 29 123-45-67 из «291234567», «80291234567», «375291234567»; иной номер оставляем как ввели
    function fmtTel(raw) {
      var d = String(raw || '').replace(/\D/g, '');
      if (/^80\d{9}$/.test(d)) d = '375' + d.slice(2);
      if (/^\d{9}$/.test(d)) d = '375' + d;
      if (/^375\d{9}$/.test(d)) return '+375 ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + '-' + d.slice(8, 10) + '-' + d.slice(10);
      return String(raw || '').trim();
    }
    if (form.elements.phone) form.elements.phone.addEventListener('blur', function () { this.value = fmtTel(this.value); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var note = String(form.elements.note.value || '').trim();
      if (!picked.length && !note) {
        err.hidden = false; err.textContent = 'Отметьте хотя бы одну работу или опишите, что случилось, в комментарии.';
        if (add) add.focus();
        return;
      }
      var tel = form.elements.phone;
      if (tel) {
        tel.value = fmtTel(tel.value);
        if (tel.value.replace(/\D/g, '').length < 9) {
          err.hidden = false; err.textContent = 'Укажите номер телефона, чтобы сервис мог с вами связаться.';
          tel.focus();
          return;
        }
      }
      err.hidden = true;
      var text = compose();
      $('[data-bk-text]').textContent = text;
      $$('[data-send]', ticket).forEach(function (a) {
        var k = a.getAttribute('data-send');
        if (k === 'sms') a.href = 'sms:' + a.getAttribute('data-to') + '?&body=' + encodeURIComponent(text);
        if (k === 'wa') a.href = a.href.split('?')[0] + '?text=' + encodeURIComponent(text);
        if (k === 'viber') a.href = a.href.split('&draft=')[0] + '&draft=' + encodeURIComponent(text);
      });
      ticket.hidden = false; form.hidden = true;
      ticket.focus({ preventScroll: true });
      if (dlg) dlg.scrollTop = 0;
    });
    function copy(then) {
      var text = $('[data-bk-text]').textContent;
      var done = function () { var n = $('[data-bk-copied]'); if (n) n.hidden = false; if (then) then(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { fallback(text); done(); });
      else { fallback(text); done(); }
    }
    function fallback(text) {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* нет доступа */ } document.body.removeChild(ta);
    }
    if (ticket) {
      ticket.addEventListener('click', function (e) {
        var t = e.target.closest && e.target.closest('[data-copy], [data-send=viber], [data-send=telegram], [data-bk-edit]');
        if (!t) return;
        if (t.hasAttribute('data-bk-edit')) { ticket.hidden = true; form.hidden = false; if (dlg) dlg.scrollTop = 0; return; }
        if (t.hasAttribute('data-copy')) { copy(); return; }
        copy(); // в Viber/Telegram текст не всегда подставляется сам — кладём его в буфер обмена
      });
    }
  }

  /* ---------- нижняя панель на телефоне ---------- */
  var dock = $('[data-dock]');
  if (dock && 'IntersectionObserver' in window) {
    var vis = { hero: true, booking: false };
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { vis[x.target.id === 'booking' ? 'booking' : 'hero'] = x.isIntersecting; });
      dock.classList.toggle('is-on', !vis.hero && !vis.booking);
    }, { threshold: 0 });
    var heroCta = $('.hero__cta'); if (heroCta) { heroCta.id = heroCta.id || 'hero-cta'; io.observe(heroCta); }
  }

  /* ---------- появление при прокрутке ---------- */
  var rv = $$('.rv');
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); ro.unobserve(x.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach(function (el, i) { el.style.transitionDelay = (Math.min(i % 4, 3) * 70) + 'ms'; ro.observe(el); });
  } else {
    document.documentElement.classList.add('no-io');
    rv.forEach(function (el) { el.classList.add('in'); });
  }
  paint();
})();
