/**
 * Приёмщик анкеты гостя — свадьба Евгения и Екатерины, 17.04.2027
 *
 * Скрипт привязывается к Google Таблице и дописывает каждый ответ новой строкой
 * на лист «Ответы». Настройка (один раз, ~5 минут):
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
 * После изменения кода не забудьте Deploy → Manage deployments → Edit → New version,
 * иначе по URL продолжит работать старая версия.
 */

var SHEET_NAME = 'Ответы';

// [ключ в JSON анкеты, заголовок столбца]
var COLUMNS = [
  ['submittedAt', 'Дата'],
  ['name', 'Имя и фамилия'],
  ['attending', 'Присутствие'],
  ['guests', 'Кол-во гостей'],
  ['guestNames', 'Имена остальных гостей'],
  ['drinks', 'Напитки'],
  ['parking', 'Парковка'],
  ['song', 'Песня']
];

var COLUMN_WIDTHS = [150, 200, 180, 100, 240, 240, 200, 260];

/** POST из анкеты: { name, attending, guests, guestNames, drinks, parking, song, submittedAt } */
function doPost(e) {
  var data;
  try {
    data = JSON.parse((e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad-json' });
  }

  // Скрытое поле-ловушка заполнено — это бот. Отвечаем «успехом», чтобы не выдать себя.
  if (data.company) return json_({ ok: true });
  if (!data.name) return json_({ ok: false, error: 'no-name' });

  // Несколько гостей могут отправить анкету одновременно — записываем по очереди
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var timestamp = data.submittedAt ? new Date(data.submittedAt) : new Date();
    var row = COLUMNS.map(function (col) {
      if (col[0] === 'submittedAt') return formatTimestamp_(timestamp);
      return data[col[0]] == null ? '' : String(data[col[0]]);
    });
    getSheet_().appendRow(row);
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

/** Запускается один раз при настройке: создаёт лист «Ответы» с шапкой. */
function setup() {
  getSheet_();
}

function getSheet_() {
  var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error('Скрипт не привязан к таблице. Откройте Apps Script из самой таблицы: Расширения → Apps Script.');
  }
  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
    sheet.appendRow(COLUMNS.map(function (col) { return col[1]; }));
    sheet.getRange(1, 1, 1, COLUMNS.length)
      .setFontWeight('bold')
      .setBackground('#F5F1E9')
      .setFontColor('#3B2318');
    sheet.setFrozenRows(1);
    COLUMN_WIDTHS.forEach(function (width, i) { sheet.setColumnWidth(i + 1, width); });
  }
  return sheet;
}

function formatTimestamp_(date) {
  return Utilities.formatDate(date, Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
}

function json_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
