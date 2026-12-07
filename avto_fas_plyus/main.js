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

// Плавающая кнопка звонка: не дублирует видимые кнопки — прячется, пока на экране кнопки первого экрана или финальный блок.
(function () {
  var fab = document.querySelector('.fab');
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
    top();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#booking"]');
    if (!a) return;
    var svc = a.getAttribute('data-svc');
    if (svc) [].forEach.call(form.querySelectorAll('input[name=svc]'), function (c) { c.checked = c.value === svc; });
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
  dlg.addEventListener('click', function (e) {
    if (e.target === dlg || (e.target.closest && e.target.closest('[data-bk-close]'))) dlg.close ? dlg.close() : dlg.removeAttribute('open');
  });
  if (location.hash === '#booking') openBk();

  var done = document.querySelector('.bk-done[data-manual]');
  var sent = document.querySelector('.bk-sent');
  var err = form.querySelector('.bk__error');

  // Если у сервиса открыт приём заявок в кабинете — отправляем туда; иначе клиент шлёт текст сам (SMS/WhatsApp).
  var cab = form.getAttribute('data-cabinet');
  var mode = 'manual', ids = {};
  if (cab && window.fetch) {
    fetch(cab + '/api/public/config').then(function (r) { return r.json(); }).then(function (c) {
      if (!c || !c.intake || !c.tariffs) return;
      c.tariffs.items.forEach(function (i) { ids[i.name.toLowerCase()] = i.id; });
      mode = 'cabinet';
      [].forEach.call(form.querySelectorAll('[data-cabinet-only]'), function (x) { x.hidden = false; });
      form.querySelector('.bk__submit').textContent = 'Отправить заявку';
      var lead = document.querySelector('.booking__lead');
      if (lead) lead.textContent = 'Отметьте, что нужно, и отправьте заявку — мастер перезвонит и подтвердит время.';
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
  if (form.photos) form.photos.addEventListener('change', function () {
    var n = form.photos.files.length, h = form.querySelector('[data-photos-hint]');
    if (h) h.textContent = n > 5 ? 'Выбрано ' + n + ' — можно не больше 5' : n ? 'Выбрано фото: ' + n : 'Например, шина, диск или ошибка на панели. Можно без фото.';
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
  }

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
    var when = date ? date + (time ? ', около ' + time : '') : time ? 'около ' + time : 'любое время, подскажите свободное';
    var lines = [
      'Здравствуйте! Хочу записаться в ' + form.getAttribute('data-company') + '.',
      'Нужно: ' + svc.join(', '),
    ];
    if (form.car.value.trim()) lines.push('Авто: ' + form.car.value.trim());
    lines.push('Когда удобно: ' + when);
    if (form.note.value.trim()) lines.push('Комментарий: ' + form.note.value.trim());
    if (form.name.value.trim()) lines.push('Меня зовут ' + form.name.value.trim() + '.');
    text = lines.join('\n');

    if (mode === 'cabinet') {
      var name = form.name.value.trim(), phone = form.phone.value.trim();
      if (!name) return fail('Напишите, как к вам обращаться', form.name);
      if (!/^\+?[\d\s()-]{7,20}$/.test(phone) || phone.replace(/\D/g, '').length < 9) return fail('Проверьте номер телефона', form.phone);
      var items = svc.map(function (s) { return { id: ids[s.toLowerCase()], qty: 1 }; });
      if (items.every(function (i) { return i.id; })) {
        var btn = form.querySelector('.bk__submit');
        btn.disabled = true; btn.textContent = 'Отправляю…';
        var fd = new FormData();
        var pics = [].slice.call(form.photos && form.photos.files || []);
        fd.set('data', JSON.stringify({ name: name, phone: phone, contact: 'call', car: form.car.value.trim(), desired_time: when, wishes: form.note.value.trim(), items: items }));
        if (pics.length > 5) { btn.disabled = false; btn.textContent = 'Отправить заявку'; return fail('Не больше 5 фото', form.photos); }
        Promise.all(pics.map(shrink)).then(function (blobs) {
          blobs.forEach(function (bl) { fd.append('photos', bl, 'photo.jpg'); });
          return fetch(cab + '/api/requests', { method: 'POST', body: fd });
        }).then(function (r) {
          return r.json().then(function (j) { return { ok: r.ok, j: j }; });
        }).then(function (res) {
          btn.disabled = false; btn.textContent = 'Отправить заявку';
          if (!res.ok) throw new Error(res.j && res.j.error);
          sent.querySelector('.bk-sent__text').textContent = 'Номер заявки ' + res.j.id + '. Мастер позвонит на ' + phone + ', чтобы подтвердить время.';
          form.hidden = true; sent.hidden = false;
          top();
        }).catch(function (x) {
          btn.disabled = false; btn.textContent = 'Отправить заявку';
          if (x && x.photo) return fail(x.message + ' или уберите его', form.photos);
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
