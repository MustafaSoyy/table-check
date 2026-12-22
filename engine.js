'use strict';
function parseCSV(text, delimiter = ',') {
  if (typeof delimiter !== 'string' || delimiter.length !== 1 || /["\r\n]/.test(delimiter))
    throw new Error('Use one delimiter character other than a quote or line break');
  if (typeof text !== 'string') throw new TypeError('Expected CSV text');
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i+1] === '"') { field += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (c === delimiter || c === '\n' || c === '\r') {
      row.push(field);
      field = ''; closed = false;
      if (c !== delimiter) {
        if (c === '\r' && text[i+1] === '\n') i++;
        rows.push(row); row = [];
      }
    } else if (closed || (c === '"' && field)) {
      throw new Error('Invalid quoting at record ' + (rows.length + 1));
    } else if (c === '"') quoted = true;
    else field += c;
  }
  if (quoted) throw new Error('Unclosed quoted field');
  if (row.length || field || closed) rows.push([...row, field]);
  return rows;
}

function audit(text, delimiter = ',', key = '') {
  if (typeof key !== 'string') throw new TypeError('Expected a text key column');
  const [header, ...rows] = parseCSV(text, delimiter);
  if (!header || !rows.length) throw new Error('Include a header and at least one data row');
  const names = header.map(s => s.trim());
  if (names.includes('') || new Set(names).size !== names.length) throw new Error('Use unique, nonempty column names');
  const index = key ? names.indexOf(key.trim()) : 0;
  if (index < 0) throw new Error('Key column not found');
  const keys = new Map(), issues = [], flagged = new Set();
  rows.forEach((row, i) => {
    const record = i + 2;
    function flag(column, reason) {
      flagged.add(record);
      issues.push({record, column, reason});
    }
    if (row.length !== names.length) flag('—', 'Expected ' + names.length + ' fields, got ' + row.length);
    names.forEach((name, j) => {
      const value = (row[j] ?? '').trim();
      if (!value) return flag(name, 'Missing value');
      if (j === index) {
        if (keys.has(value)) flag(name, 'Duplicate of record ' + keys.get(value));
        else keys.set(value, record);
      }
      if (/email$/i.test(name) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) flag(name, 'Invalid email format');
      if (/(?:^|[^a-z])date$/.test(name.toLowerCase()) || /(?:Date|DATE)$/.test(name)) {
        const date = new Date(value + 'T00:00:00Z');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || isNaN(date.getTime()) || date.toISOString().slice(0,10) !== value) flag(name, 'Invalid ISO date');
      }
    });
  });
  return {records: rows.length, columns: names.length, flagged: flagged.size, key: names[index], issues};
}

if (typeof module !== 'undefined') {
  module.exports = {audit, parseCSV};
  if (require.main === module) {
    try {
      const data = require('node:fs').readFileSync(process.argv[2] === '-' ? 0 : process.argv[2], 'utf8');
      const result = audit(data, process.argv[3], process.argv[4]);
      console.log(JSON.stringify(result, null, 2));
      process.exitCode = result.flagged ? 1 : 0;
    } catch (error) {
      console.error(error.message);
      process.exitCode = 2;
    }
  }
}
