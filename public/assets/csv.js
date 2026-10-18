(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MDCCCsv = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var HEADERS = Object.freeze([
    'scene_id', 'title', 'engine', 'character', 'prompt',
    'motion_reference', 'character_reference', 'aspect', 'duration', 'notes'
  ]);
  var MAX_BYTES = 1024 * 1024;
  var MAX_ROWS = 200;
  var REQUIRED_VALUES = ['scene_id', 'title', 'engine', 'prompt', 'aspect', 'duration'];
  var MAX_LENGTHS = Object.freeze({ scene_id: 120, title: 120, prompt: 4000,
    character: 180, motion_reference: 255, character_reference: 255, notes: 4000 });

  function error(row, field, column, message) {
    return { row: row, field: field, column: column, message: message };
  }

  function normalizeHeader(value) {
    var normalized = value.trim().toLowerCase().replace(/[\s-]+/g, '_');
    return normalized === 'sceneid' ? 'scene_id' : normalized;
  }

  function byteLength(value) {
    var bytes = 0;
    for (var i = 0; i < value.length; i++) {
      var code = value.charCodeAt(i);
      if (code < 0x80) bytes++;
      else if (code < 0x800) bytes += 2;
      else if (code >= 0xD800 && code <= 0xDBFF && i + 1 < value.length &&
          value.charCodeAt(i + 1) >= 0xDC00 && value.charCodeAt(i + 1) <= 0xDFFF) {
        bytes += 4;
        i++;
      } else bytes += 3;
      if (bytes > MAX_BYTES) return bytes;
    }
    return bytes;
  }

  // Row numbers refer to CSV records, so a quoted multiline prompt is one row.
  function tokenize(source) {
    var records = [];
    var cells = [];
    var field = '';
    var quoted = false;
    var closedQuote = false;
    var started = false;

    function appendRecord() {
      cells.push(field);
      records.push(cells);
      cells = [];
      field = '';
      closedQuote = false;
      started = false;
      return records.length > MAX_ROWS + 1;
    }

    for (var i = source.charCodeAt(0) === 0xFEFF ? 1 : 0; i < source.length; i++) {
      var ch = source[i];
      if (quoted) {
        if (ch === '"') {
          if (source[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            quoted = false;
            closedQuote = true;
          }
        } else field += ch;
        continue;
      }
      if (closedQuote && ch !== ',' && ch !== '\r' && ch !== '\n') {
        return { records: records, errors: [error(records.length + 1, null, cells.length + 1,
          'Unexpected text after a closing quote; use a comma or newline, or escape an embedded quote as "".')] };
      }
      if (ch === '"') {
        if (field.length) {
          return { records: records, errors: [error(records.length + 1, null, cells.length + 1,
            'A quote must begin a field. Enclose the entire value in quotes and escape embedded quotes as "".')] };
        }
        quoted = true;
        started = true;
      } else if (ch === ',') {
        cells.push(field);
        field = '';
        closedQuote = false;
        started = true;
      } else if (ch === '\r' || ch === '\n') {
        if (appendRecord()) return { records: records, errors: [error(MAX_ROWS + 2, null, null,
          'CSV exceeds the limit of ' + MAX_ROWS + ' data rows. Split it into smaller files.')] };
        if (ch === '\r' && source[i + 1] === '\n') i++;
      } else {
        field += ch;
        started = true;
      }
    }
    if (quoted) return { records: records, errors: [error(records.length + 1, null, cells.length + 1,
      'This quoted field is not closed. Add its closing quote.')] };
    if (started || field.length || cells.length || closedQuote) {
      if (appendRecord()) return { records: records, errors: [error(MAX_ROWS + 2, null, null,
        'CSV exceeds the limit of ' + MAX_ROWS + ' data rows. Split it into smaller files.')] };
    }
    return { records: records, errors: [] };
  }

  function parse(source) {
    var result = { source: source, headers: [], rows: [], errors: [], valid: false };
    if (typeof source !== 'string') {
      result.errors.push(error(1, null, null, 'CSV input must be a text string.'));
      return result;
    }
    if (byteLength(source) > MAX_BYTES) {
      result.errors.push(error(1, null, null, 'CSV exceeds the 1 MiB (1,048,576 byte) size limit.'));
      return result;
    }
    var parsed = tokenize(source);
    if (!parsed.records.length && !parsed.errors.length) {
      result.errors.push(error(1, null, null, 'CSV is empty. Add the header row and at least one scene.'));
      return result;
    }
    if (parsed.records.length) result.headers = parsed.records[0].map(normalizeHeader);
    if (parsed.errors.length) {
      result.errors = parsed.errors.map(function (item) {
        if (item.row > 1 && item.column) item.field = result.headers[item.column - 1] || null;
        return item;
      });
      return result;
    }

    var seenHeaders = Object.create(null);
    result.headers.forEach(function (header, index) {
      if (seenHeaders[header]) result.errors.push(error(1, header || null, index + 1,
        'Duplicate header "' + header + '". Each header must appear once.'));
      seenHeaders[header] = true;
      if (HEADERS.indexOf(header) < 0) result.errors.push(error(1, header || null, index + 1,
        'Unknown header "' + parsed.records[0][index] + '". Use the downloadable CSV template.'));
    });
    HEADERS.forEach(function (header) {
      if (!seenHeaders[header]) result.errors.push(error(1, header, null, 'Missing required header "' + header + '".'));
    });
    if (result.errors.length) return result;
    if (parsed.records.length < 2) {
      result.errors.push(error(2, null, null, 'CSV contains only a header. Add at least one scene.'));
      return result;
    }

    var sceneIds = Object.create(null);
    parsed.records.slice(1).forEach(function (cells, index) {
      var rowNumber = index + 2;
      if (cells.length !== result.headers.length) {
        result.errors.push(error(rowNumber, null, null,
          'Expected ' + result.headers.length + ' columns but found ' + cells.length +
          '. Quote values containing commas and include empty optional columns.'));
        return;
      }
      var row = {};
      result.headers.forEach(function (header, cellIndex) { row[header] = cells[cellIndex]; });
      function rowError(fieldName, message) {
        result.errors.push(error(rowNumber, fieldName, result.headers.indexOf(fieldName) + 1, message));
      }
      REQUIRED_VALUES.forEach(function (fieldName) {
        if (!row[fieldName].trim()) rowError(fieldName, 'Enter a non-empty ' + fieldName + ' value.');
      });
      Object.keys(MAX_LENGTHS).forEach(function (fieldName) {
        if (row[fieldName].length > MAX_LENGTHS[fieldName]) rowError(fieldName,
          fieldName + ' exceeds its limit of ' + MAX_LENGTHS[fieldName] + ' characters.');
      });
      var sceneIdKey = row.scene_id.trim();
      if (sceneIdKey) {
        if (sceneIds[sceneIdKey]) rowError('scene_id', 'Duplicate scene_id "' + row.scene_id +
          '"; first used on row ' + sceneIds[sceneIdKey] + '. Use a unique scene ID.');
        else sceneIds[sceneIdKey] = rowNumber;
      }
      row.engine = row.engine.trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (row.engine && row.engine !== 'local_h3' && row.engine !== 'kling_motion') {
        rowError('engine', 'Unsupported engine "' + row.engine + '". Use local_h3 or kling_motion.');
      }
      row.aspect = row.aspect.trim();
      if (row.aspect && ['16:9', '9:16', '1:1'].indexOf(row.aspect) < 0) {
        rowError('aspect', 'Use aspect 16:9, 9:16, or 1:1.');
      }
      var durationText = row.duration.trim();
      if (durationText && (!/^\d+$/.test(durationText) || Number(durationText) < 1 || Number(durationText) > 30)) {
        rowError('duration', 'Duration must be a whole number of seconds from 1 to 30.');
      } else if (durationText) row.duration = Number(durationText);
      result.rows.push(row);
      if (!result.rowNumbers) result.rowNumbers = [];
      result.rowNumbers.push(rowNumber);
    });
    result.valid = result.errors.length === 0;
    return result;
  }

  function quote(value) {
    var text = value === undefined || value === null ? '' : String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  function serialize(rows) {
    if (!Array.isArray(rows)) throw new TypeError('CSV rows must be an array.');
    return [HEADERS.join(',')].concat(rows.map(function (row) {
      return HEADERS.map(function (header) { return quote(row[header]); }).join(',');
    })).join('\r\n') + '\r\n';
  }

  function template() {
    return serialize([
      { scene_id: 'scene_001', title: 'Morning at the community garden', engine: 'local_h3',
        character: '', prompt: 'A slow pan across raised garden beds in soft morning light.',
        motion_reference: '', character_reference: 'garden.png', aspect: '16:9', duration: 5,
        notes: 'Opening shot' },
      { scene_id: 'scene_002', title: 'Workshop demonstration', engine: 'local_h3',
        character: '', prompt: 'Show the instructor demonstrating a simple woodworking technique.',
        motion_reference: '', character_reference: 'instructor.png',
        aspect: '16:9', duration: 5, notes: 'Use your own approved reference media' }
    ]);
  }

  return Object.freeze({ HEADERS: HEADERS, MAX_BYTES: MAX_BYTES, MAX_ROWS: MAX_ROWS, MAX_LENGTHS: MAX_LENGTHS,
    parse: parse, serialize: serialize, template: template });
}));
