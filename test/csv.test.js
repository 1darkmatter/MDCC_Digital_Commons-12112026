'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const csv = require('../public/assets/csv');

function scene(overrides = {}) {
  return { scene_id: 'scene_001', title: 'Studio demonstration', engine: 'local_h3',
    character: '', prompt: 'A ceramic bowl on a workbench.', motion_reference: '',
    character_reference: '', aspect: '16:9', duration: 5, notes: '', ...overrides };
}
function parseRows(rows) { return csv.parse(csv.serialize(rows)); }
function hasError(result, field, pattern) {
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.field === field && pattern.test(error.message)),
    JSON.stringify(result.errors));
}

test('neutral template conforms to the contract without adding a default character', () => {
  const result = csv.parse(csv.template());
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.rows.length, 2);
  assert.ok(result.rows.every(row => row.character === ''));
  assert.deepEqual(result.headers, csv.HEADERS);
});

test('round trips quoted commas, CRLF, embedded quotes, Unicode, and exact prompt whitespace', () => {
  const input = scene({ title: 'Workshop, day 1', prompt: '  Say "hello", then pause.\r\nNext line: 🌻.  ',
    character: '  Guest instructor  ', notes: 'Line one\nLine two' });
  const source = '\uFEFF' + csv.serialize([input]);
  const result = csv.parse(source);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.source, source);
  assert.deepEqual(result.rows[0], input);
});

test('accepts reordered human-readable headers and friendly engine names', () => {
  const headers = [...csv.HEADERS].reverse().map(header => header.replaceAll('_', ' '));
  const input = scene({ engine: 'Local H3' });
  const source = headers.join(',') + '\n' + [...csv.HEADERS].reverse().map(key => input[key]).join(',');
  const result = csv.parse(source);
  assert.equal(result.valid, true, JSON.stringify(result.errors));
  assert.equal(result.rows[0].engine, 'local_h3');
  assert.equal(parseRows([scene({ engine: 'Kling Motion' })]).rows[0].engine, 'kling_motion');
  assert.equal(csv.parse(csv.serialize([scene()]).replace('scene_id', 'SceneID')).valid, true);
});

test('supports LF, CR, and CRLF delimiters without adding a trailing empty row', () => {
  for (const ending of ['\n', '\r', '\r\n']) {
    const source = csv.serialize([scene()]).replaceAll('\r\n', ending);
    assert.equal(csv.parse(source).rows.length, 1);
    assert.equal(csv.parse(source).valid, true);
    assert.equal(csv.parse(source.slice(0, -ending.length)).valid, true);
  }
});

test('rejects duplicate headers after normalizing spaces and case', () => {
  const source = csv.serialize([scene()]).replace('title', 'Scene ID');
  const result = csv.parse(source);
  hasError(result, 'scene_id', /Duplicate header/);
  hasError(result, 'title', /Missing required header/);
  assert.equal(result.rows.length, 0);
});

test('rejects unknown headers and missing optional-value column headers', () => {
  const source = csv.serialize([scene()]).replace('notes', 'mood');
  const result = csv.parse(source);
  hasError(result, 'mood', /Unknown header/);
  hasError(result, 'notes', /Missing required header/);
});

test('rejects incorrect row widths and blank records', () => {
  for (const values of ['one,two', csv.HEADERS.map(() => 'x').concat('extra').join(','), '']) {
    const result = csv.parse(csv.HEADERS.join(',') + '\n' + values + '\n');
    hasError(result, null, /Expected 10 columns/);
    assert.equal(result.errors[0].row, 2);
  }
});

test('rejects duplicate scene IDs after trimming identifiers with first occurrence context', () => {
  const result = parseRows([scene({ scene_id: ' scene_001 ' }), scene()]);
  hasError(result, 'scene_id', /first used on row 2/);
  assert.equal(result.errors[0].row, 3);
  assert.equal(result.errors[0].column, 1);
});

test('validates every required value and permits empty optional values', () => {
  for (const field of ['scene_id', 'title', 'engine', 'prompt', 'aspect', 'duration']) {
    hasError(parseRows([scene({ [field]: ' \t ' })]), field, /non-empty/);
  }
  assert.equal(parseRows([scene()]).valid, true);
});

test('allows only the two declared engines and supported aspect ratios', () => {
  hasError(parseRows([scene({ engine: 'remote_unknown' })]), 'engine', /local_h3 or kling_motion/);
  hasError(parseRows([scene({ aspect: '4:3' })]), 'aspect', /16:9, 9:16, or 1:1/);
  for (const aspect of ['16:9', '9:16', '1:1']) assert.equal(parseRows([scene({ aspect })]).valid, true);
});

test('duration is an integer in [1, 30], excluding nondecimal forms', () => {
  for (const duration of ['0', '31', '-1', '1.5', '1e1', '0x10', 'NaN', 'Infinity']) {
    hasError(parseRows([scene({ duration })]), 'duration', /whole number/);
  }
  for (const duration of [1, 30, '05', ' 8 ']) {
    const result = parseRows([scene({ duration })]);
    assert.equal(result.valid, true);
    assert.equal(result.rows[0].duration, Number(duration));
  }
});

test('malformed quotes report the CSV record and affected field', () => {
  for (const [value, message] of [
    ['"unclosed', /not closed/], ['plain"quote', /quote must begin/], ['"closed"extra', /after a closing quote/]
  ]) {
    const source = csv.HEADERS.join(',') + '\nscene_001,Title,local_h3,,' + value;
    const result = csv.parse(source);
    hasError(result, 'prompt', message);
    assert.equal(result.errors[0].row, 2);
    assert.equal(result.errors[0].column, 5);
  }
});

test('errors after multiline fields use logical CSV row numbers', () => {
  const result = parseRows([scene({ prompt: 'Line 1\nLine 2' }), scene({ scene_id: 'scene_002', duration: 31 })]);
  hasError(result, 'duration', /whole number/);
  assert.equal(result.errors[0].row, 3);
});

test('enforces 200 data rows, allowing exactly the limit', () => {
  const rows = Array.from({ length: csv.MAX_ROWS }, (_, index) => scene({ scene_id: `scene_${index}` }));
  assert.equal(parseRows(rows).valid, true);
  const result = parseRows(rows.concat(scene({ scene_id: 'overflow' })));
  hasError(result, null, /200 data rows/);
  assert.equal(result.errors[0].row, 202);
});

test('enforces byte size rather than UTF-16 character length', () => {
  const rows = Array.from({ length: csv.MAX_ROWS }, (_, index) => scene({ scene_id: `scene_${index}`, prompt: 'a'.repeat(4000) }));
  let remaining = csv.MAX_BYTES - Buffer.byteLength(csv.serialize(rows), 'utf8');
  for (const row of rows) {
    row.notes = 'x'.repeat(Math.min(4000, remaining));
    remaining -= row.notes.length;
  }
  const exact = csv.serialize(rows);
  assert.equal(Buffer.byteLength(exact, 'utf8'), csv.MAX_BYTES);
  assert.equal(csv.parse(exact).valid, true);
  hasError(csv.parse(exact + 'x'), null, /size limit/);
  const unicode = csv.serialize([scene({ prompt: '🌻'.repeat(Math.ceil(csv.MAX_BYTES / 4)) })]);
  assert.ok(unicode.length < csv.MAX_BYTES);
  hasError(csv.parse(unicode), null, /size limit/);
});

test('enforces field lengths while retaining supplied text exactly', () => {
  for (const [field, limit] of Object.entries(csv.MAX_LENGTHS)) {
    const exact = parseRows([scene({ [field]: 'x'.repeat(limit) })]);
    assert.equal(exact.valid, true, JSON.stringify(exact.errors));
    hasError(parseRows([scene({ [field]: 'x'.repeat(limit + 1) })]), field, /exceeds its limit/);
  }
  const input = scene({ scene_id: ' scene_001 ', title: ' Title ', prompt: ' Prompt ', character: ' Person ',
    motion_reference: ' motion.mp4 ', character_reference: ' person.png ', notes: ' Notes ' });
  assert.deepEqual(parseRows([input]).rows[0], input);
});

test('handles empty, BOM-only, header-only and nontext inputs without throwing', () => {
  for (const source of ['', '\uFEFF', csv.HEADERS.join(','), null, undefined, 5]) {
    const result = csv.parse(source);
    assert.equal(result.valid, false);
    assert.ok(result.errors.length > 0);
    assert.equal(result.source, source);
  }
});

test('treats object prototype property names as ordinary scene IDs', () => {
  const result = parseRows([scene({ scene_id: '__proto__' }), scene({ scene_id: 'constructor' })]);
  assert.equal(result.valid, true);
  hasError(parseRows([scene({ scene_id: '__proto__' }), scene({ scene_id: '__proto__' })]), 'scene_id', /Duplicate/);
});

test('exports the same dependency-free browser API without CommonJS', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(require.resolve('../public/assets/csv'), 'utf8'), context);
  assert.equal(typeof context.MDCCCsv.parse, 'function');
  assert.equal(context.MDCCCsv.parse(csv.template()).valid, true);
});
