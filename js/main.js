/* Евгений & Екатерина — логика страницы.
   Настройки — в js/config.js, список гостей — в js/guests.js.
   Без этого файла страница остаётся читаемой:
   пропадут только появление блоков, таймер и отправка анкеты. */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var CONFIG = window.WEDDING_CONFIG || {};
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- Персональное приглашение: ?to=код из js/guests.js ---------- */

  var intro = $('#intro');
  // Персональный режим анкеты: включается, когда у гостя из js/guests.js задан
  // people (список приглашённых любой длины). Код и название приглашения уходят
  // в отправку анкеты вместе с ответами по каждому человеку
  var partyPeople = [];
  var partyCode = '';
  var partyInvitation = '';

  (function () {
    var code = new URLSearchParams(window.location.search).get('to');
    if (!code) return;
    var list = window.WEDDING_GUESTS || {};
    var key = code.toLowerCase();
    // Неизвестный код (или совпавший с именем свойства прототипа) — не ошибка:
    // страница просто остаётся в общем виде
    var guest = Object.prototype.hasOwnProperty.call(list, key) ? list[key] : null;
    if (!guest) return;

    var greetingText = 'Дорогие ' + guest.name + '!';
    ['guestGreeting', 'introGreeting'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = greetingText;
    });

    // Имя анкеты предзаполняем, но не блокируем — гость может его поправить
    var form = $('#rsvpForm');
    if (form && form.elements.name && !form.elements.name.value) {
      form.elements.name.value = guest.name;
    }

    if (guest) initPartyForm(guest, key);
    if (intro) openIntro();
  })();

  /* Opening-экран: карточка поверх страницы, закрывается кнопкой или Escape */

  function openIntro() {
    intro.hidden = false;
    document.body.classList.add('intro-open');
    // Рефлоу, чтобы переход сработал сразу после снятия hidden
    void intro.offsetWidth;
    intro.classList.add('is-open');

    var openBtn = $('#introOpen');
    if (openBtn) openBtn.focus();

    var closing = false;
    function closeIntro() {
      if (closing) return;
      closing = true;
      intro.classList.remove('is-open');
      document.body.classList.remove('intro-open');
      // Дождаться конца перехода прозрачности и убрать слой из потока
      window.setTimeout(function () { intro.hidden = true; }, reduceMotion ? 0 : 500);
      document.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Escape') closeIntro();
      // Внутри карточки единственная интерактивная цель — кнопка: Tab остаётся на ней
      if (e.key === 'Tab') {
        e.preventDefault();
        if (openBtn) openBtn.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    if (openBtn) openBtn.addEventListener('click', closeIntro, { once: true });
  }

  /* ---------- Шапка: фон появляется при прокрутке ---------- */

  var header = $('#siteHeader');
  var burger = $('#burger');
  var nav = $('#siteNav');

  function onScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Мобильное меню ---------- */

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.classList.toggle('menu-open', open);
  }

  burger.addEventListener('click', function () {
    setMenu(!nav.classList.contains('is-open'));
  });

  // Клик по ссылке внутри меню закрывает его (на десктопе меню открытым не бывает)
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) setMenu(false);
  });

  // При переходе на десктопную ширину открытое меню само сворачивается
  var desktopQuery = window.matchMedia('(min-width: 900px)');
  var onDesktopChange = function (e) { if (e.matches) setMenu(false); };
  if (desktopQuery.addEventListener) desktopQuery.addEventListener('change', onDesktopChange);
  else desktopQuery.addListener(onDesktopChange);

  /* ---------- Появление блоков и прочерчивание маршрутов при прокрутке ---------- */

  var animated = $$('.reveal, .route');

  // Длину каждой линии записываем в CSS-переменную — от неё строится анимация «прочерчивания»
  $$('.route__path').forEach(function (path) {
    if (typeof path.getTotalLength !== 'function') return;
    var len = Math.ceil(path.getTotalLength()) + 2;
    path.style.setProperty('--len', len + 'px');
  });

  if ('IntersectionObserver' in window && !reduceMotion) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    animated.forEach(function (el) { revealObserver.observe(el); });
  } else {
    animated.forEach(function (el) { el.classList.add('is-visible'); });
  }

  /* ---------- Обратный отсчёт ---------- */

  var countdown = $('#countdown');
  if (countdown) {
    var deadline = new Date(countdown.getAttribute('data-deadline')).getTime();
    var units = {};
    $$('[data-unit]', countdown).forEach(function (el) { units[el.getAttribute('data-unit')] = el; });

    var pad = function (n) { return (n < 10 ? '0' : '') + n; };

    var tick = function () {
      var diff = deadline - Date.now();
      if (!isFinite(deadline) || diff <= 0) {
        // Дата прошла — отсчёт больше не нужен
        countdown.hidden = true;
        window.clearInterval(countdownTimer);
        return;
      }
      var days = Math.floor(diff / 86400000);
      var hours = Math.floor(diff % 86400000 / 3600000);
      var minutes = Math.floor(diff % 3600000 / 60000);
      units.days.textContent = String(days);
      units.hours.textContent = pad(hours);
      units.minutes.textContent = pad(minutes);
    };

    var countdownTimer = window.setInterval(tick, 30000);
    tick();
    if (deadline - Date.now() > 0) countdown.hidden = false;
  }

  /* ---------- Фото пары: показывается, когда файл появился ---------- */

  var heroPhoto = $('#heroPhoto');
  if (heroPhoto && CONFIG.couplePhoto) {
    var photo = new Image();
    photo.alt = 'Евгений и Екатерина';
    photo.decoding = 'async';
    photo.onload = function () { heroPhoto.insertBefore(photo, heroPhoto.firstChild); };
    photo.src = CONFIG.couplePhoto;
  }

  /* ---------- Референсы образов: просмотр в полный размер ---------- */

  var lightbox = $('#lightbox');
  var lightboxImg = $('#lightboxImg');

  $$('[data-lightbox]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      lightboxImg.src = btn.getAttribute('data-lightbox');
      lightboxImg.alt = btn.getAttribute('data-alt') || '';
      if (typeof lightbox.showModal === 'function') lightbox.showModal();
      else window.open(btn.getAttribute('data-lightbox'), '_blank');
    });
  });

  $('#lightboxClose').addEventListener('click', function () { lightbox.close(); });
  lightbox.addEventListener('click', function (e) { if (e.target === lightbox) lightbox.close(); });

  /* ---------- Контакты организатора из конфига ---------- */

  var digits = (CONFIG.organizerPhone || '').replace(/\D/g, '');
  if (CONFIG.organizerTelegram) {
    $('#organizerLink').href = 'https://t.me/' + CONFIG.organizerTelegram;
  } else if (digits) {
    $('#organizerLink').href = 'https://t.me/+' + digits;
  }
  if (CONFIG.organizerPhone) {
    $('#organizerPhone').href = 'tel:' + CONFIG.organizerPhone;
    $('#organizerPhone').textContent = formatPhone(CONFIG.organizerPhone);
  }

  var maxLink = $('#organizerMax');
  if (maxLink) {
    if (CONFIG.organizerMax) maxLink.href = CONFIG.organizerMax;
    else maxLink.hidden = true;
  }

  function formatPhone(phone) {
    var d = phone.replace(/\D/g, '');
    return d.length === 11 ? '+' + d[0] + ' (' + d.slice(1, 4) + ') ' + d.slice(4, 7) + '-' + d.slice(7, 9) + '-' + d.slice(9, 11) : phone;
  }

  /* ---------- Плавающая кнопка «Подтвердить участие» на телефоне ---------- */

  var floatingCta = $('#floatingCta');
  var hero = $('.hero');
  var rsvpSection = $('#rsvp');

  if (floatingCta && 'IntersectionObserver' in window) {
    var inView = { hero: true, rsvp: false };
    var ctaObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.target === hero) inView.hero = entry.isIntersecting;
        if (entry.target === rsvpSection) inView.rsvp = entry.isIntersecting;
      });
      floatingCta.classList.toggle('is-visible', !inView.hero && !inView.rsvp);
    }, { threshold: 0.12 });
    ctaObserver.observe(hero);
    ctaObserver.observe(rsvpSection);
  }

  /* ============================================================
     Анкета гостя
     ============================================================ */

  var form = $('#rsvpForm');
  var result = $('#formResult');
  var submitBtn = $('#submitBtn');
  var submitLabel = $('#submitLabel');

  if (!form) return;

  /* --- Персональная анкета: блок на каждого приглашённого (js/guests.js → people) ---
     Вызывается из блока персонализации до настройки остальной анкеты, поэтому
     элементы ищет в документе сама, не полагаясь на переменные ниже. */

  function initPartyForm(guest, code) {
    var people = Array.isArray(guest && guest.people)
      ? guest.people.filter(function (p) { return p && String(p).trim(); })
        .map(function (p) { return String(p).trim(); })
      : [];
    var host = document.getElementById('partyFields');
    var block = document.getElementById('partyBlock');
    if (!people.length || !host || !block) return; // без people анкета остаётся общей
    partyPeople = people;
    partyCode = String(code || '');
    partyInvitation = String(guest.name || '');

    var formEl = $('#rsvpForm');

    // Поле имени остаётся в форме скрытым: его значение уходит в отправку
    var nameField = document.getElementById('nameField');
    if (nameField) nameField.hidden = true;

    // Общие вопросы «придёте?» и «сколько вас?» заменяются персональными блоками:
    // количество считается само по ответам
    var attendingField = $('input[name="attending"]', formEl).closest('.field');
    if (attendingField) attendingField.hidden = true;
    var guestsField = $('input[name="guests"]', formEl).closest('.field');
    if (guestsField) guestsField.hidden = true;

    partyPeople.forEach(function (person, i) {
      var fieldset = document.createElement('fieldset');
      fieldset.className = 'field';

      var legend = document.createElement('legend');
      legend.textContent = person;
      fieldset.appendChild(legend);

      var chips = document.createElement('div');
      chips.className = 'chips';
      [['yes', 'Да, с удовольствием!'], ['no', 'К сожалению, не смогу']].forEach(function (pair) {
        var label = document.createElement('label');
        label.className = 'chip';
        var input = document.createElement('input');
        input.type = 'radio';
        input.name = 'person' + i;
        input.value = pair[0];
        var span = document.createElement('span');
        span.textContent = pair[1];
        label.appendChild(input);
        label.appendChild(span);
        chips.appendChild(label);
      });
      fieldset.appendChild(chips);

      var error = document.createElement('p');
      error.className = 'field__error';
      error.hidden = true;
      fieldset.appendChild(error);

      host.appendChild(fieldset);
    });

    block.hidden = false;
  }

  function partyAnswers() {
    return partyPeople.map(function (person, i) {
      var answer = oneOf('person' + i);
      return { person: person, coming: answer === 'yes', answered: answer !== '' };
    });
  }

  function partyComing() {
    return partyAnswers().some(function (a) { return a.coming; });
  }

  function checkedValues(name) {
    return $$('input[name="' + name + '"]:checked', form).map(function (i) { return i.value; });
  }

  function oneOf(name) { return checkedValues(name)[0] || ''; }

  function textValue(name) {
    var el = form.elements[name];
    return el && !el.disabled ? el.value.trim() : '';
  }

  /* --- Условные блоки: вопросы для тех, кто придёт --- */

  function refreshVisibility() {
    // В персональной форме «придут» = есть хоть одно личное «да»
    var coming = partyPeople.length ? partyComing() : oneOf('attending') === 'yes';
    var guests = oneOf('guests');

    $('[data-when="attending"]', form).hidden = !coming;

    // Общие вопросы про количество и имена остальных — только в общей форме
    var withCompany = !partyPeople.length && coming && guests !== '' && guests !== '1';
    var namesField = $('[data-when="guests"]', form);
    namesField.hidden = !withCompany;
    form.elements.guestNames.disabled = !withCompany;
  }

  form.addEventListener('change', function (e) {
    // «Не употребляю алкоголь» не сочетается с остальными напитками
    if (e.target.name === 'drinks') {
      var none = $('input[name="drinks"][value="Не употребляю алкоголь"]', form);
      if (e.target === none && none.checked) {
        $$('input[name="drinks"]', form).forEach(function (i) { if (i !== none) i.checked = false; });
      } else if (e.target.checked) {
        none.checked = false;
      }
    }
    refreshVisibility();
    clearFieldError(e.target);
  });

  form.addEventListener('input', function (e) { clearFieldError(e.target); });
  refreshVisibility();

  /* --- Проверка перед отправкой --- */

  function fieldOf(el) { return el.closest('.field'); }

  function clearFieldError(el) {
    var field = fieldOf(el);
    if (!field) return;
    field.classList.remove('has-error');
    var msg = $('.field__error', field);
    if (msg) msg.hidden = true;
  }

  function showFieldError(el, message) {
    var field = fieldOf(el);
    field.classList.add('has-error');
    var msg = $('.field__error', field);
    if (msg) { msg.textContent = message; msg.hidden = false; }
    if (!firstInvalid) firstInvalid = el;
  }

  var firstInvalid = null;

  function validate() {
    firstInvalid = null;
    $$('.field.has-error', form).forEach(function (f) {
      f.classList.remove('has-error');
      var msg = $('.field__error', f);
      if (msg) msg.hidden = true;
    });

    if (partyPeople.length) {
      // У каждого приглашённого должен быть свой ответ
      partyAnswers().forEach(function (a, i) {
        if (!a.answered) showFieldError($('input[name="person' + i + '"]', form), 'Скажите, придёт ли ' + a.person);
      });
    } else {
      if (textValue('name').length < 2) showFieldError(form.elements.name, 'Напишите, пожалуйста, как к вам обращаться');

      var attending = oneOf('attending');
      if (!attending) showFieldError($('input[name="attending"]', form), 'Выберите один из вариантов');

      if (attending === 'yes') {
        var guests = oneOf('guests');
        if (!guests) showFieldError($('input[name="guests"]', form), 'Укажите, сколько вас будет');

        if (guests === '2' || guests === '3 и более') {
          if (textValue('guestNames').length < 2) showFieldError(form.elements.guestNames, 'Напишите имена тех, кто придёт с вами');
        }
      }
    }

    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  /* --- Сбор ответов ---
     Контракт с приёмщиком (google-apps-script/Code.gs):
     персональная форма — code, invitation и массив people [{name, attending}],
     общая — плоские поля name/attending/guests/guestNames. attending — boolean. */

  function collect() {
    var company = form.elements.company ? form.elements.company.value : '';

    if (partyPeople.length) {
      var answers = partyAnswers();
      var anyComing = answers.some(function (a) { return a.coming; });

      return {
        submittedAt: new Date().toISOString(),
        code: partyCode,
        invitation: partyInvitation,
        people: answers.map(function (a) {
          return { name: a.person, attending: a.coming };
        }),
        drinks: anyComing ? checkedValues('drinks').join(', ') : '',
        parking: anyComing ? oneOf('parking') : '',
        song: anyComing ? textValue('song') : '',
        // Скрытое поле-ловушка: люди его не видят, боты заполняют
        company: company
      };
    }

    var coming = oneOf('attending') === 'yes';
    return {
      submittedAt: new Date().toISOString(),
      code: '',
      invitation: '',
      name: textValue('name'),
      attending: coming,
      guests: coming ? oneOf('guests') : '',
      guestNames: coming ? textValue('guestNames') : '',
      drinks: coming ? checkedValues('drinks').join(', ') : '',
      parking: coming ? oneOf('parking') : '',
      song: coming ? textValue('song') : '',
      // Скрытое поле-ловушка: люди его не видят, боты заполняют
      company: company
    };
  }

  function buildMessage(p) {
    var lines = ['Анкета гостя · Евгений & Екатерина · 17.04.2027'];
    var attendingLine;

    if (p.people && p.people.length) {
      // Персональная форма: по каждому приглашённому
      var comingList = p.people.filter(function (g) { return g.attending; })
        .map(function (g) { return g.name; });
      var declinedList = p.people.filter(function (g) { return !g.attending; })
        .map(function (g) { return g.name; });

      lines.push('Приглашение: ' + p.invitation);
      attendingLine = comingList.length ? 'Да, с удовольствием!' : 'К сожалению, не смогу';
      if (comingList.length) lines.push('Придут: ' + comingList.join(', ') + ' — ' + comingList.length);
      if (declinedList.length) lines.push('Не придут: ' + declinedList.join(', '));
    } else {
      lines.push('Имя: ' + p.name);
      attendingLine = p.attending ? 'Да, с удовольствием!' : 'К сожалению, не смогу';
      if (p.guests) lines.push('Гостей: ' + p.guests);
      if (p.guestNames) lines.push('Со мной: ' + p.guestNames);
    }

    lines.splice(1, 0, 'Присутствие: ' + attendingLine);
    if (p.drinks) lines.push('Напитки: ' + p.drinks);
    if (p.parking) lines.push('Парковка: ' + p.parking);
    if (p.song) lines.push('Песня: ' + p.song);
    return lines.join('\n');
  }

  /* --- Отправка в Google Таблицу через Apps Script --- */

  function sendToSheet(payload) {
    var url = CONFIG.rsvpEndpoint;
    if (!url || !window.fetch) return Promise.reject(new Error('endpoint-not-configured'));

    return fetch(url, {
      method: 'POST',
      mode: 'cors',
      // Apps Script отвечает редиректом на свой контент-сервер. Обычный запрос
      // из-за этого падает по CORS (хотя строка в таблицу уже записана), поэтому
      // редирект не следуем: браузер вернёт ответ типа opaqueredirect — это и есть
      // подтверждение, что скрипт существует и принял запрос.
      redirect: 'manual',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // без preflight-запроса
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (res.type === 'opaqueredirect') return true;
      if (res.ok && (res.headers.get('content-type') || '').indexOf('json') !== -1) {
        return res.json().then(function (data) { return !!(data && data.ok); });
      }
      throw new Error('unexpected-response');
    }).then(function (ok) {
      if (!ok) throw new Error('rejected');
    });
  }

  /* --- Результат отправки --- */

  var RESULTS = {
    yes: {
      icon: 'check',
      title: 'Спасибо! Ещё одна точка нашего маршрута построена.',
      text: 'До встречи 17 апреля!'
    },
    no: {
      icon: 'check',
      title: 'Спасибо, что предупредили заранее.',
      text: 'Будем скучать — и обязательно увидимся!'
    },
    manual: {
      icon: 'message',
      title: 'Ваш ответ готов — отправьте его организатору.',
      text: 'Перешлите текст ниже Валерии в Telegram или WhatsApp: мы всё внесём в список гостей.'
    },
    error: {
      icon: 'message',
      title: 'Не получилось отправить ответ автоматически.',
      text: 'Попробуйте ещё раз или перешлите текст ответа организатору — мы его получим.'
    }
  };

  var ICONS = {
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    message: '<path d="M4 6.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9.5L5 20.5V16.5H6a2 2 0 0 1-2-2z"/>'
  };

  function showResult(variant, payload) {
    var data = RESULTS[variant];
    var manual = variant === 'manual' || variant === 'error';

    result.classList.toggle('form-result--warning', manual);
    $('#resultIcon').innerHTML = ICONS[data.icon];
    $('#resultTitle').textContent = data.title;
    $('#resultText').textContent = data.text;

    var actions = $('#resultActions');
    var retry = $('#resultRetry');
    actions.hidden = !manual;
    retry.hidden = variant !== 'error';

    if (manual) {
      var message = buildMessage(payload);
      var text = encodeURIComponent(message);
      var url = encodeURIComponent(CONFIG.siteUrl || window.location.href);

      $('#resultTelegram').href = CONFIG.organizerTelegram
        ? 'https://t.me/' + CONFIG.organizerTelegram + '?text=' + text
        : 'https://t.me/share/url?url=' + url + '&text=' + text;
      $('#resultWhatsapp').href = 'https://wa.me/' + digits + '?text=' + text;
      $('#resultCopy').dataset.text = message;
      $('#resultPreview').textContent = message;
    }

    $('#resultPreview').hidden = !manual;

    form.hidden = true;
    result.hidden = false;
    result.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
  }

  $('#resultCopy').addEventListener('click', function () {
    var text = this.dataset.text || '';
    var done = function () {
      var label = this;
      label.textContent = 'Скопировано';
      window.setTimeout(function () { label.textContent = 'Скопировать текст'; }, 2000);
    }.bind(this);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {});
    } else {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (err) { /* не вышло — текст можно выделить вручную */ }
      document.body.removeChild(ta);
    }
  });

  $('#resultRetry').addEventListener('click', function () {
    result.hidden = true;
    form.hidden = false;
    form.elements.name.focus();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitBtn.disabled) return;
    if (!validate()) return;

    var payload = collect();
    submitBtn.disabled = true;
    submitLabel.textContent = 'Отправляем…';

    // Заполненная ловушка — это бот: показываем «спасибо» и ничего не отправляем
    (payload.company ? Promise.resolve() : sendToSheet(payload))
      .then(function () {
        showResult(payload.attending ? 'yes' : 'no', payload);
      })
      .catch(function (err) {
        // Endpoint не настроен — это не ошибка для гостя, а запасной сценарий
        showResult(err && err.message === 'endpoint-not-configured' ? 'manual' : 'error', payload);
      })
      .then(function () {
        submitBtn.disabled = false;
        submitLabel.textContent = 'Отправить ответ';
      });
  });
})();
