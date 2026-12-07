// Карта по нажатию: виджет Яндекса весит ~1 МБ, не грузим его, пока не попросят.
(function () {
  var box = document.querySelector('.map[data-map]');
  if (!box) return;
  var btn = box.querySelector('.map__load');
  btn.addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = box.getAttribute('data-map');
    f.title = box.getAttribute('data-title') || 'Карта';
    f.setAttribute('allowfullscreen', '');
    box.replaceChild(f, btn);
  });
})();

// «Ещё N» ↔ «Свернуть»
(function () {
  var list = document.querySelectorAll('details.more');
  for (var i = 0; i < list.length; i++) (function (d) {
    var s = d.querySelector('summary');
    var more = s.textContent;
    d.addEventListener('toggle', function () { s.textContent = d.open ? 'Свернуть' : more; });
  })(list[i]);
})();

// «Открыто сейчас» по часам из карточки, время — Гродно (Europe/Minsk).
(function () {
  var H = window.HOURS;
  if (!H) return;
  var KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var NAMES = { mon: 'пн', tue: 'вт', wed: 'ср', thu: 'чт', fri: 'пт', sat: 'сб', sun: 'вс' };

  var now;
  try {
    var parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Minsk', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
    var get = function (t) { return parts.filter(function (p) { return p.type === t; })[0].value; };
    var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get('weekday')];
    now = { day: wd, min: +get('hour') * 60 + +get('minute') };
  } catch (e) { return; }

  var toMin = function (s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; };
  var today = KEYS[now.day];

  var marks = document.querySelectorAll('[data-days~="' + today + '"]');
  for (var j = 0; j < marks.length; j++) marks[j].classList.add('is-today');

  var badge = document.querySelector('[data-open-badge]');
  if (!badge) return;
  var label = badge.querySelector('span');
  var h = H[today];

  var B = window.HOURS_BREAK;
  if (Array.isArray(h) && B && now.min >= toMin(B[0]) && now.min < toMin(B[1])) {
    label.textContent = 'Перерыв · откроется в ' + B[1];
    badge.classList.add('is-closed');
  } else if (Array.isArray(h) && now.min >= toMin(h[0]) && now.min < toMin(h[1])) {
    label.textContent = 'Открыто до ' + h[1];
    badge.classList.add('is-open');
  } else {
    // ищем ближайшее открытие
    var text = null;
    for (var i = 0; i < 7; i++) {
      var k = KEYS[(now.day + i) % 7];
      var hh = H[k];
      if (!Array.isArray(hh)) continue;
      if (i === 0 && now.min >= toMin(hh[0])) continue;
      text = 'Закрыто · откроется ' + (i === 0 ? 'сегодня' : i === 1 ? 'завтра' : 'в ' + NAMES[k]) + ' в ' + hh[0];
      break;
    }
    if (!text) return;
    label.textContent = text;
    badge.classList.add('is-closed');
  }
  badge.hidden = false;
})();

// Плавающая кнопка звонка / нижняя панель «Позвонить | Записаться»: не дублирует видимые кнопки — прячется, пока на экране кнопки первого экрана или финальный блок.
(function () {
  var fab = document.querySelector('.fab, .bbar');
  if (!fab || !('IntersectionObserver' in window)) return;
  var targets = document.querySelectorAll('.hero__cta, .final');
  if (!targets.length) return;
  var seen = new Map();
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
    var any = false;
    seen.forEach(function (v) { if (v) any = true; });
    fab.classList.toggle('is-away', any);
  });
  for (var i = 0; i < targets.length; i++) io.observe(targets[i]);
})();

// Запись: собираем текст заявки и открываем SMS / WhatsApp на номер сервиса. Сайт ничего не отправляет сам.
(function () {
  var form = document.querySelector('form.bk');
  if (!form) return;
  // Окно записи поверх страницы: открывается любой ссылкой на #booking
  var dlg = document.getElementById('booking');
  var top = function () { if (dlg.scrollTo) dlg.scrollTo(0, 0); else dlg.scrollTop = 0; };
  function openBk(e) {
    if (e) e.preventDefault();
    if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    document.body.classList.add('bk-open');
    top();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#booking"]');
    if (!a) return;
    var svc = a.getAttribute('data-svc');
    if (svc) {
      [].forEach.call(form.querySelectorAll('input[name=svc]'), function (c) { c.checked = c.value === svc; });
      updateSum();
    }
    openBk(e);
  });
  // Карточка на первом экране: «открыто сейчас / откроется…» из того же расчёта по часам
  var next = document.querySelector('[data-next-open]');
  var badge = document.querySelector('[data-open-badge]');
  if (next && badge && !badge.hidden) {
    next.textContent = badge.querySelector('span').textContent;
    next.className += badge.classList.contains('is-open') ? ' is-open' : ' is-closed';
    next.hidden = false;
  }
  // Нижняя панель возвращается, когда окно закрыто (кнопка, фон, Esc)
  dlg.addEventListener('close', function () { document.body.classList.remove('bk-open'); });
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || (e.target.closest && e.target.closest('[data-bk-close]'))) { if (dlg.close) dlg.close(); else { dlg.removeAttribute('open'); document.body.classList.remove('bk-open'); } }
  });
  if (location.hash === '#booking') openBk();

  var done = document.querySelector('.bk-done[data-manual]');
  var sent = document.querySelector('.bk-sent');
  var err = form.querySelector('.bk__error');

  // Если у сервиса открыт приём заявок в кабинете — отправляем туда; иначе клиент шлёт текст сам (SMS/WhatsApp).
  var cab = form.getAttribute('data-cabinet');
  var mode = 'manual', ids = {}, slotMode = false, slotMin = 30, slotsFor = '';
  var CONTACT = { call: 'звонок', whatsapp: 'WhatsApp', viber: 'Viber', telegram: 'Telegram' };

  // Цены услуг: на чипах (data-price, data-from) и живая сумма под ними
  var chipsBox = form.querySelector('input[name=svc]');
  chipsBox = chipsBox && chipsBox.closest('.bk__chips');
  var sumEl = form.querySelector('[data-sum]');
  var CUR = 'руб.';
  function money(n) { return String(Math.round(n * 100) / 100).replace('.', ',') + ' ' + CUR; }
  // Выбранные услуги: [{ name, price (число или null), from }]
  function picks() {
    return [].map.call(form.querySelectorAll('input[name=svc]:checked'), function (c) {
      var p = c.getAttribute('data-price');
      return { name: c.value, price: p === null || p === '' || isNaN(+p) ? null : +p, from: c.hasAttribute('data-from') };
    });
  }
  // null, если ни у одной выбранной услуги нет цены
  function calcSum() {
    var total = 0, priced = 0, from = false, sel = picks();
    sel.forEach(function (s) {
      if (s.price === null) return;
      total += s.price; priced++;
      if (s.from) from = true;
    });
    if (!priced) return null;
    var partial = priced < sel.length;
    return { text: (from || partial ? 'от ' : '') + money(total), partial: partial };
  }
  function updateSum() {
    if (!sumEl) return;
    var s = calcSum();
    sumEl.hidden = !s;
    if (s) sumEl.textContent = 'Предварительно: ' + s.text + (s.partial ? ' + услуги, которые оцениваются при осмотре.' : ' Точную цену назовёт мастер.');
  }
  form.addEventListener('change', function (e) {
    if (e.target && e.target.name === 'svc') updateSum();
  });
  updateSum();

  // Услуги из кабинета: пересобираем чипы формы и чипы на первом экране; отмеченное сохраняем по названию
  function rebuildServices(items) {
    if (!chipsBox) return;
    var was = {}, any = false;
    [].forEach.call(form.querySelectorAll('input[name=svc]:checked'), function (c) { was[c.value.toLowerCase()] = true; });
    chipsBox.innerHTML = '';
    items.forEach(function (it) {
      var lab = document.createElement('label'), inp = document.createElement('input'), sp = document.createElement('span');
      lab.className = 'bk__chip';
      inp.type = 'checkbox'; inp.name = 'svc'; inp.value = it.name;
      inp.setAttribute('data-price', it.price === null ? '' : String(it.price));
      if (was[it.name.toLowerCase()]) { inp.checked = true; any = true; }
      sp.appendChild(document.createTextNode(it.name));
      if (it.price !== null) {
        var sm = document.createElement('small');
        sm.className = 'bk__price';
        sm.textContent = '· ' + money(it.price);
        sp.appendChild(document.createTextNode(' '));
        sp.appendChild(sm);
      }
      lab.appendChild(inp); lab.appendChild(sp);
      chipsBox.appendChild(lab);
    });
    if (!any) chipsBox.querySelector('input').checked = true;
    var tz = document.querySelector('.bk-card__svc');
    if (tz) {
      tz.innerHTML = '';
      items.forEach(function (it) {
        var a = document.createElement('a');
        a.className = 'bk-card__chip'; a.href = '#booking';
        a.setAttribute('data-svc', it.name); a.textContent = it.name;
        tz.appendChild(a);
      });
    }
    updateSum();
  }

  if (cab && window.fetch) {
    fetch(cab + '/api/public/config').then(function (r) { return r.json(); }).then(function (c) {
      if (!c || !c.tariffs || !c.tariffs.items || !c.tariffs.items.length) return;
      var items = c.tariffs.items.filter(function (i) { return i && i.name; }).map(function (i) {
        var p = i.price === null || i.price === undefined || i.price === '' ? null : Number(i.price);
        return { id: i.id, name: String(i.name), price: p === null || isNaN(p) || p < 0 ? null : p };
      });
      if (!items.length) return;
      if (!c.tariffs.currency || c.tariffs.currency === 'BYN') CUR = 'руб.'; else CUR = c.tariffs.currency;
      items.forEach(function (i) { ids[i.name.toLowerCase()] = i.id; });
      rebuildServices(items);
      if (!c.intake) return;
      mode = 'cabinet';
      [].forEach.call(form.querySelectorAll('[data-cabinet-only]'), function (x) { x.hidden = false; });
      form.querySelector('.bk__submit').textContent = 'Отправить заявку';
      var lead = document.querySelector('.booking__lead');
      // Есть часы работы — клиент выбирает свободное время из сетки, занятое не предлагаем
      if (H) {
        slotMode = true; slotMin = c.slot_minutes || 30;
        var tf = form.querySelector('[data-time-field]');
        if (tf) tf.hidden = true;
        form.querySelector('.bk__when').className += ' bk__when--date';
        loadSlots(true);
      }
      if (lead) lead.textContent = slotMode
        ? 'Отметьте, что нужно, выберите свободное время и отправьте заявку — мастер свяжется и подтвердит запись.'
        : 'Отметьте, что нужно, и отправьте заявку — мастер свяжется и подтвердит время.';
    }).catch(function () {});
  }
  // Сжимаем фото на устройстве: до 1600 px, JPEG — так проходит лимит 1,5 МБ
  function shrink(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var k = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        (function tryQ(qs) {
          c.toBlob(function (bl) {
            if (bl && bl.size <= 1.4 * 1024 * 1024) return res(bl);
            if (qs.length > 1) return tryQ(qs.slice(1));
            var e = new Error('Фото слишком большое'); e.photo = true; rej(e);
          }, 'image/jpeg', qs[0]);
        })([0.82, 0.65, 0.5]);
      };
      img.onerror = function () { URL.revokeObjectURL(url); var e = new Error('Не получилось прочитать фото — выберите JPEG или PNG'); e.photo = true; rej(e); };
      img.src = url;
    });
  }
  // Выбранные фото видны в форме миниатюрами, лишнее можно убрать; после отправки — те же фото в подтверждении
  var picked = [], thumbs = form.querySelector('[data-thumbs]');
  var photosHint = form.querySelector('[data-photos-hint]');
  var PH_DEFAULT = photosHint ? photosHint.textContent : '';
  function drawThumbs(box, removable) {
    if (!box) return;
    box.innerHTML = '';
    picked.forEach(function (p, i) {
      var fig = document.createElement('div');
      fig.className = 'bk__thumb';
      var img = document.createElement('img');
      img.src = p.url; img.alt = 'Фото ' + (i + 1);
      fig.appendChild(img);
      if (removable) {
        var x = document.createElement('button');
        x.type = 'button'; x.className = 'bk__thumb-x'; x.textContent = '✕';
        x.setAttribute('data-i', i); x.setAttribute('aria-label', 'Убрать фото ' + (i + 1));
        fig.appendChild(x);
      }
      box.appendChild(fig);
    });
    box.hidden = !picked.length;
  }
  function photosChanged(over) {
    drawThumbs(thumbs, true);
    if (!photosHint) return;
    photosHint.textContent = over ? 'Можно не больше 5 фото — лишние не добавлены'
      : picked.length ? 'Добавлено фото: ' + picked.length + ' из 5' + (picked.length < 5 ? ', можно добавить ещё' : '') : PH_DEFAULT;
    photosHint.classList.toggle('is-warn', !!over);
  }
  if (form.photos) form.photos.addEventListener('change', function () {
    var over = false;
    [].forEach.call(form.photos.files, function (f) {
      if (picked.length >= 5) { over = true; return; }
      picked.push({ file: f, url: URL.createObjectURL(f) });
    });
    form.photos.value = '';
    photosChanged(over);
  });
  if (thumbs) thumbs.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('.bk__thumb-x');
    if (!x) return;
    var p = picked.splice(+x.getAttribute('data-i'), 1)[0];
    if (p) URL.revokeObjectURL(p.url);
    photosChanged(false);
  });
  var H = window.HOURS || null;
  var KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DOW = ['воскресенье', 'понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу'];
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  // Сегодня по Минску
  function minskToday() {
    try {
      var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Minsk', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
      var g = function (t) { return +p.filter(function (x) { return x.type === t; })[0].value; };
      return new Date(Date.UTC(g('year'), g('month') - 1, g('day')));
    } catch (e) { var d = new Date(); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
  }
  function fmt(d) { return pad(d.getUTCDate()) + '.' + pad(d.getUTCMonth() + 1) + '.' + d.getUTCFullYear(); }
  // Принимаем 16.12.2026, 16.12.26 и 16.12 (без года — ближайшее такое число)
  function parse(s) {
    var m = /^(\d{1,2})[.\/-](\d{1,2})(?:[.\/-](\d{2}|\d{4}))?$/.exec(String(s).trim());
    if (!m) return null;
    var today = minskToday();
    var y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : today.getUTCFullYear();
    var d = new Date(Date.UTC(y, +m[2] - 1, +m[1]));
    if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return null;
    if (!m[3] && d < today) d.setUTCFullYear(y + 1);
    return d;
  }
  var toMin = function (s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; };
  var isoOf = function (d) { return d.toISOString().slice(0, 10); };
  var hhmm = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); };
  function minskNowMin() {
    try {
      var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Minsk', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      var g = function (t) { return +p.filter(function (x) { return x.type === t; })[0].value; };
      return g('hour') * 60 + g('minute');
    } catch (e) { var n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
  }

  // Маски: цифры → ДД.ММ.ГГГГ и ЧЧ:ММ
  form.date.addEventListener('input', function () {
    var v = form.date.value.replace(/\D/g, '').slice(0, 8);
    form.date.value = [v.slice(0, 2), v.slice(2, 4), v.slice(4)].filter(Boolean).join('.');
    hint();
  });
  form.date.addEventListener('blur', function () {
    var d = parse(form.date.value);
    if (d) { form.date.value = fmt(d); hint(); }
  });
  form.time.addEventListener('input', function () {
    var v = form.time.value.replace(/\D/g, '').slice(0, 4);
    form.time.value = v.length > 2 ? v.slice(0, 2) + ':' + v.slice(2) : v;
    hint();
  });
  var dayBtns = form.querySelectorAll('[data-add]');
  for (var i = 0; i < dayBtns.length; i++) dayBtns[i].addEventListener('click', function (e) {
    var d = minskToday();
    d.setUTCDate(d.getUTCDate() + +e.currentTarget.getAttribute('data-add'));
    form.date.value = fmt(d);
    hint();
  });

  // Подсказка: часы работы в выбранный день
  var hintEl = form.querySelector('[data-hours-hint]');
  function dayHours(d) { return H ? H[KEYS[d.getUTCDay()]] : null; }
  function hint() {
    var d = parse(form.date.value);
    for (var i = 0; i < dayBtns.length; i++) {
      var x = minskToday(); x.setUTCDate(x.getUTCDate() + +dayBtns[i].getAttribute('data-add'));
      dayBtns[i].classList.toggle('is-on', !!d && fmt(x) === form.date.value);
    }
    if (!d || !H) { hintEl.textContent = ''; return; }
    var h = dayHours(d);
    hintEl.textContent = Array.isArray(h) ? 'В ' + DOW[d.getUTCDay()] + ' сервис работает ' + h[0] + '–' + h[1] : 'В ' + DOW[d.getUTCDay()] + ' сервис не работает — выберите другой день';
    hintEl.classList.toggle('is-warn', !Array.isArray(h));
    loadSlots();
  }

  // Свободное время: сетка по часам работы, занятое в кабинете — неактивно
  var slotsEl = form.querySelector('[data-slots]');
  function renderSlots(d, busy) {
    var h = dayHours(d);
    slotsEl.innerHTML = '';
    if (!Array.isArray(h)) { slotsEl.hidden = true; return; }
    var today = fmt(d) === fmt(minskToday()), nowM = minskNowMin(), free = 0;
    var busyM = busy.map(toMin);
    for (var m = toMin(h[0]); m + slotMin <= toMin(h[1]); m += slotMin) {
      var t = hhmm(m), taken = busyM.some(function (x) { return Math.abs(x - m) < slotMin; });
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'bk__slot'; b.textContent = t; b.setAttribute('data-t', t);
      if (taken || (today && m <= nowM)) {
        b.disabled = true;
        if (taken) { b.className += ' is-busy'; b.title = 'Занято'; b.setAttribute('aria-label', t + ', занято'); }
      } else free++;
      var on = !b.disabled && form.time.value === t;
      if (on) b.className += ' is-on';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      slotsEl.appendChild(b);
    }
    if (form.time.value && !slotsEl.querySelector('.is-on')) form.time.value = '';
    slotsEl.hidden = false;
    if (!free) { hintEl.textContent = 'На этот день свободного времени нет — выберите другой день'; hintEl.classList.add('is-warn'); }
  }
  function loadSlots(force) {
    if (!slotMode) return;
    var d = parse(form.date.value);
    if (!d || d < minskToday() || !Array.isArray(dayHours(d))) { slotsEl.hidden = true; slotsFor = ''; form.time.value = ''; return; }
    var key = isoOf(d);
    if (key === slotsFor && !force) return;
    slotsFor = key;
    slotsEl.hidden = false;
    slotsEl.innerHTML = '<span class="bk__hint">Смотрю свободное время…</span>';
    var show = function (busy) { if (slotsFor === key) renderSlots(d, busy); };
    fetch(cab + '/api/public/busy?date=' + key).then(function (r) { return r.json(); })
      .then(function (j) { show(j.busy || []); }, function () { show([]); });
  }
  slotsEl.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.bk__slot');
    if (!b || b.disabled) return;
    form.time.value = b.getAttribute('data-t');
    [].forEach.call(slotsEl.querySelectorAll('.bk__slot'), function (x) {
      var on = x === b;
      x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    err.hidden = true;
  });

  function fail(msg, field) {
    err.textContent = msg; err.hidden = false;
    if (field) field.focus();
    return false;
  }

  var text = '';
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    var svc = [].map.call(form.querySelectorAll('input[name=svc]:checked'), function (c) { return c.value; });
    if (!svc.length) return fail('Отметьте, что нужно сделать');
    var date = form.date.value.trim(), time = form.time.value.trim();
    var d = null;
    if (date) {
      d = parse(date);
      if (!d) return fail('Дата — например ' + fmt(minskToday()) + ' или ' + fmt(minskToday()).slice(0, 5), form.date);
      form.date.value = date = fmt(d);
      if (d < minskToday()) return fail('Эта дата уже прошла', form.date);
      if (H && !Array.isArray(dayHours(d))) return fail('В этот день сервис не работает — выберите другой', form.date);
    }
    if (time) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return fail('Время — в формате ЧЧ:ММ, например 14:30', form.time);
      var h = d && dayHours(d);
      if (Array.isArray(h) && (toMin(time) < toMin(h[0]) || toMin(time) >= toMin(h[1]))) return fail('Сервис в этот день работает ' + h[0] + '–' + h[1], form.time);
    }
    var when = date ? date + (time ? (slotMode ? ', ' : ', около ') + time : '') : time ? 'около ' + time : 'любое время, подскажите свободное';
    var contact = (form.querySelector('input[name=contact]:checked') || {}).value || 'call';
    var sum = calcSum();
    var lines = [
      'Здравствуйте! Хочу записаться в ' + form.getAttribute('data-company') + '.',
      'Нужно: ' + picks().map(function (s) { return s.name + (s.price === null ? '' : ' (' + (s.from ? 'от ' : '') + money(s.price) + ')'); }).join(', '),
    ];
    if (sum) lines.push('Предварительно: ' + sum.text);
    if (form.car.value.trim()) lines.push('Авто: ' + form.car.value.trim());
    lines.push('Когда удобно: ' + when);
    if (form.note.value.trim()) lines.push('Комментарий: ' + form.note.value.trim());
    if (contact !== 'call') lines.push('Удобнее связаться: ' + CONTACT[contact]);
    if (form.name.value.trim()) lines.push('Меня зовут ' + form.name.value.trim() + '.');
    text = lines.join('\n');

    if (mode === 'cabinet') {
      var name = form.name.value.trim(), phone = form.phone.value.trim();
      if (!name) return fail('Напишите, как к вам обращаться', form.name);
      if (!/^\+?[\d\s()-]{7,20}$/.test(phone) || phone.replace(/\D/g, '').length < 9) return fail('Проверьте номер телефона', form.phone);
      if (slotMode && (!d || !time)) return fail(!d ? 'Выберите день записи' : 'Выберите свободное время', !d ? form.date : null);
      var items = svc.map(function (s) { return { id: ids[s.toLowerCase()], qty: 1 }; });
      if (items.every(function (i) { return i.id; })) {
        var btn = form.querySelector('.bk__submit');
        btn.disabled = true; btn.textContent = 'Отправляю…';
        var fd = new FormData();
        var pics = picked.map(function (p) { return p.file; });
        fd.set('data', JSON.stringify({ name: name, phone: phone, contact: contact, car: form.car.value.trim(), desired_time: when, slot: slotMode && d && time ? isoOf(d) + 'T' + time : null, wishes: form.note.value.trim(), items: items }));
        Promise.all(pics.map(shrink)).then(function (blobs) {
          blobs.forEach(function (bl) { fd.append('photos', bl, 'photo.jpg'); });
          return fetch(cab + '/api/requests', { method: 'POST', body: fd });
        }).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
        }).then(function (res) {
          btn.disabled = false; btn.textContent = 'Отправить заявку';
          if (!res.ok) { var er = new Error(res.j && res.j.error); er.status = res.status; er.busy = res.j && res.j.busy; throw er; }
          sent.querySelector('.bk-sent__text').textContent = 'Номер заявки ' + res.j.id + '. ' + (contact === 'call' ? 'Мастер позвонит на ' + phone : 'Мастер напишет в ' + CONTACT[contact] + ' на ' + phone) + ', чтобы подтвердить запись.';
          drawThumbs(sent.querySelector('[data-sent-thumbs]'), false);
          form.hidden = true; sent.hidden = false;
          top();
        }).catch(function (x) {
          btn.disabled = false; btn.textContent = 'Отправить заявку';
          if (x && x.photo) return fail(x.message + ' или уберите его', form.photos);
          // Время заняли, пока клиент заполнял форму, или оно уже прошло — обновляем сетку, остаёмся в форме
          if (x && (x.status === 409 || x.status === 400)) {
            fail(x.message || 'Проверьте заявку');
            if (x.busy && d) renderSlots(d, x.busy); else loadSlots(true);
            return;
          }
          mode = 'manual';
          fail((x && x.message ? x.message + '. ' : '') + 'Отправьте заявку по SMS — нажмите кнопку ещё раз');
          form.querySelector('.bk__submit').textContent = 'Составить заявку';
        });
        return;
      }
    }

    done.querySelector('.bk-done__text').textContent = text;
    var sms = done.querySelector('[data-send=sms]');
    if (sms) sms.href = 'sms:' + form.getAttribute('data-sms') + '?&body=' + encodeURIComponent(text);
    var wa = done.querySelector('[data-send=wa]');
    if (wa) wa.href = form.getAttribute('data-wa') + '?text=' + encodeURIComponent(text);
    form.hidden = true; done.hidden = false;
    top();
  });

  done.querySelector('[data-edit]').addEventListener('click', function () {
    done.hidden = true; form.hidden = false;
    top();
  });
  done.querySelector('[data-copy]').addEventListener('click', function (e) {
    var b = e.currentTarget;
    var ok = function () { b.textContent = 'Скопировано'; setTimeout(function () { b.textContent = 'Скопировать текст'; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () {});
    else { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (x) {} t.remove(); }
  });
})();
