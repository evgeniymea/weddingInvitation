/**
 * Приёмщик анкеты гостя — свадьба Евгения и Екатерины, 17.04.2027
 *
 * Скрипт привязывается к Google Таблице и дописывает ответы на лист «Ответы».
 * Настройка (один раз, ~5 минут):
 *
 *   1. Создайте Google Таблицу → Расширения → Apps Script.
 *   2. Удалите содержимое Code.gs и вставьте этот файл целиком.
 *   3. Выберите функцию setup в выпадающем списке сверху и нажмите «Выполнить»,
 *      подтвердите разрешения. В таблице появится лист «Ответы» с шапкой.
 *   4. Deploy → New deployment → тип Web app:
 *        Execute as: Me
 *        Who has access: Anyone
 *      Скопируйте URL веб-приложения и вставьте его в js/config.js (rsvpEndpoint).
 *
 * После ЛЮБОГО изменения этого файла: заново вставьте код, выполните setup()
 * (обновит шапку существующего листа) и сделайте Deploy → Manage deployments →
 * Edit → New version — иначе по URL продолжит работать старая версия.
 *
 * Контракт данных (POST JSON) — один на оба режима анкеты:
 *
 *   {
 *     submittedAt: '2027-03-01T12:00:00.000Z',
 *     code: 'max',                     // ?to= из персональной ссылки, '' — без неё
 *     invitation: 'Максим и Татьяна',  // название приглашения, '' — без неё
 *     people: [                        // персональная форма: ответ каждого приглашённого,
 *       { name: 'Максим',  attending: true  },   // длина списка любая
 *       { name: 'Татьяна', attending: false }
 *     ],
 *     drinks: 'Игристое вино',         // общие для компании ответы;
 *     parking: 'Нет',                  // пустые, если никто не приходит
 *     song: 'Кино — Группа крови',
 *     company: ''                      // honeypot: заполнено — это бот
 *   }
 *
 *   Для общей анкеты (без people) вместо массива приходят плоские поля:
 *   name, attending (boolean), guests ('1' | '2' | '3 и более'), guestNames.
 *
 * Запись: people.length > 0 → одна строка НА КАЖДОГО приглашённого (по нему
 * удобно фильтровать и собирать список присутствующих). Иначе — одна строка
 * на анкету. Общие ответы повторяются в каждой строке компании.
 */

var SHEET_NAME = 'Ответы';

// [ключ в JSON анкеты, заголовок столбца]
var COLUMNS = [
  ['submittedAt', 'Дата'],
  ['code', 'Код'],
  ['invitation', 'Приглашение'],
  ['person', 'Гость'],
  ['attending', 'Придёт'],
  ['comingCount', 'Всего придут'],
  ['guests', 'Остальные'],
  ['drinks', 'Напитки'],
  ['parking', 'Парковка'],
  ['song', 'Песня']
];

var COLUMN_WIDTHS = [150, 90, 200, 180, 90, 110, 240, 240, 200, 260];

function doPost(e) {
  var data;
  try {
    data = JSON.parse((e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad-json' });
  }

  // Скрытое поле-ловушка заполнено — это бот. Отвечаем «успехом», чтобы не выдать себя.
  if (data.company) return json_({ ok: true });

  var people = Array.isArray(data.people) ? data.people : [];
  if (!people.length && !data.name) return json_({ ok: false, error: 'no-name' });

  // Несколько гостей могут отправить анкету одновременно — записываем по очереди
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var timestamp = data.submittedAt ? new Date(data.submittedAt) : new Date();
    var sheet = getSheet_();

    if (people.length) {
      // Персональная форма: строка на каждого приглашённого, «всего придут» — общее
      var coming = people.filter(function (person) {
        return person && (person.attending === true || person.attending === 'true');
      }).length;

      var rows = people.map(function (person) {
        return row_(data, timestamp, [
          (person && person.name) || '',
          yesNo_(person && person.attending),
          String(coming),
          ''
        ]);
      });
      sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, COLUMNS.length).setValues(rows);
    } else {
      // Общая форма: одна строка на анкету
      sheet.appendRow(row_(data, timestamp, [
        data.name,
        yesNo_(data.attending),
        data.guests == null ? '' : String(data.guests),
        data.guestNames == null ? '' : String(data.guestNames)
      ]));
    }

    return json_({ ok: true });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/** Проверка, что веб-приложение живо: откройте URL в браузере — увидите {"ok":true}. */
function doGet() {
  return json_({ ok: true, service: 'rsvp' });
}

/** Запускается один раз при настройке: создаёт лист и обновляет шапку, если колонки менялись. */
function setup() {
  fixHeader_(getSheet_());
}

function getSheet_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error('Скрипт не привязан к таблице. Откройте Apps Script из самой таблицы: Расширения → Apps Script.');
  }
  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    fixHeader_(sheet);
  }
  return sheet;
}

/** Записывает шапку из COLUMNS, если она отличается от текущей. */
function fixHeader_(sheet) {
  var expected = COLUMNS.map(function (col) { return col[1]; });
  var current = sheet.getRange(1, 1, 1, expected.length).getValues()[0];
  if (current.join('\n') === expected.join('\n')) return;

  sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
  sheet.getRange(1, 1, 1, expected.length)
    .setFontWeight('bold')
    .setBackground('#F5F1E9')
    .setFontColor('#3B2318');
  sheet.setFrozenRows(1);
  COLUMN_WIDTHS.forEach(function (width, i) { sheet.setColumnWidth(i + 1, width); });
}

/** Строка таблицы: общие поля анкеты + персональная часть (Гость, Придёт, Всего придут, Остальные). */
function row_(data, timestamp, personal) {
  return [
    formatTimestamp_(timestamp),
    data.code == null ? '' : String(data.code),
    data.invitation == null ? '' : String(data.invitation),
    personal[0],
    personal[1],
    personal[2],
    personal[3],
    data.drinks == null ? '' : String(data.drinks),
    data.parking == null ? '' : String(data.parking),
    data.song == null ? '' : String(data.song)
  ];
}

function yesNo_(value) {
  // boolean из нового клиента; «true» — на случай строкового JSON;
  // «Да, с удовольствием!» — для совместимости со старой версией сайта
  return value === true || value === 'true' ||
    String(value).toLowerCase().indexOf('да') === 0 ? 'да' : 'нет';
}

function formatTimestamp_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
}

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
