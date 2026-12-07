// Приёмник детской анкеты для листа «ОС Дети» в таблице «Преподавательская деятельность».
const SPREADSHEET_ID = '1jjwDCXp5aTFe-u4QmfuCf-1ujFr9WqMmU0-Cado_24w';
const SHEET_ID = 2131557903;
const HEADERS = [
  'ID ответа', 'Время', 'Офис', 'Имя', 'Настроение', 'Что запомнилось',
  'Что получается лучше', 'Статус вычитки', 'Что давалось трудно', 'Что хочется изменить',
  'Любимая работа или задача и причина выбора', 'Идея проекта на следующее занятие'
];
const OFFICES = ['YC0', 'YC1', 'YC2'];
const MOODS = ['Могло быть и лучше', 'По-разному', 'Понравилось', 'В восторге!'];

function responseSheet() {
  const book = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = book.getSheetById(SHEET_ID);
  if (!sheet || sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0].join('|') !== HEADERS.join('|')) {
    throw new Error('Проверьте вкладку «ОС Дети» и заголовки A1:L1.');
  }
  return sheet;
}

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function field(params, key, max) {
  const value = String(params[key] || '').trim();
  if (!value || value.length > max) throw new Error('Неверное поле');
  // Сохраняем введённый текст буквально, в том числе если он похож на формулу.
  return /^[=+@'\-]/.test(value) ? "'" + value : value;
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    const p = event.parameter;
    if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(p.id) || !MOODS.includes(p.mood) || !OFFICES.includes(p.office)) {
      return json({ok: false});
    }
    const row = [p.id, new Date(), p.office, field(p,'student',80), p.mood,
      field(p,'memory',600), field(p,'skill',600), 'На вычитку',
      field(p,'difficulty',600), field(p,'wish',600),
      field(p,'favorite',600), field(p,'project',600)];
    lock.waitLock(15000);
    const sheet = responseSheet();
    const count = sheet.getLastRow();
    const previous = count > 1 && !!sheet.getRange(2, 1, count - 1, 1).createTextFinder(p.id).matchEntireCell(true).findNext();
    if (!previous) {
      sheet.appendRow(row);
      SpreadsheetApp.flush();
    }
    return json({ok: true, id: p.id, previous});
  } catch (error) {
    return json({ok: false});
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}
