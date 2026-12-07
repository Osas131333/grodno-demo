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
