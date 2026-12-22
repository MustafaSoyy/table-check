const test = require('node:test')
const assert = require('node:assert/strict')
const {audit, parseCSV} = require('./engine.js')

test('quoted fields preserve newlines and embedded quotes', () => {
  assert.deepEqual(parseCSV('id,note\n1,"a, ""b""\nc"'), [['id','note'],['1','a, "b"\nc']])
})
test('two errors count as one flagged record', () => {
  const result = audit('id,date\n1,2024-02-29\n1,2025-02-29')
  assert.equal(result.flagged, 1)
  assert.equal(result.issues.length, 2)
})
test('custom delimiter and key', () => {
  assert.equal(audit('id;code\n1;A\n2;A', ';', 'code').flagged, 1)
})
test('duplicate headers are rejected', () => {
  assert.throws(() => audit('id,id\n1,2'), /unique/)
})
test('unterminated quotes are rejected', () => {
  assert.throws(() => parseCSV('id\n"abc'), /Unclosed/)
})

test('reject ambiguous delimiters and distinguish date columns', () => {
  for (const sep of ['', '::', '"', '\n']) assert.throws(() => parseCSV('x', sep))
  assert.equal(audit('candidate,startDate\nAda,2025-02-29').issues.length, 1)
})

test('audit piped data with custom delimiter and key', () => {
  const result = require('node:child_process').spawnSync(process.execPath,
    [require.resolve('./engine.js'), '-', ';', 'name'],
    {input:'id;name\n1;Ada\n2;Ada',encoding:'utf8'})
  assert.equal(result.status,1)
  assert.equal(JSON.parse(result.stdout).flagged,1)
})

test('direct audit rejects invalid text and key types', () => {
  for (const input of [null, 42, [], {}]) assert.throws(() => parseCSV(input), /Expected CSV text/)
  assert.throws(() => audit('id\n1', ',', 42), /text key column/)
})
