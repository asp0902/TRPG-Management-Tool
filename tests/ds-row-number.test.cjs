const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const ctx = {};
vm.runInNewContext(html.slice(html.indexOf('function ds_rowNumbers('), html.indexOf('\n}', html.indexOf('function ds_rowNumbers(')) + 2)
  + '\nfunction ds_isDataRow(row) { return !!row && !row.isCategory && !row.isMemo; }\nfunction ds_isFormula(v) { return /^=./.test(String(v)); }', ctx);
const rows = [{ isCategory: true }, { cells: {} }, { cells: {} }, { isMemo: true }, { cells: { a: '1' } }];
assert.deepEqual([...ctx.ds_rowNumbers(rows)], [1, 1, 2, 2, 3], '카테고리·메모는 번호를 늘리지 않는다');
rows[4].cells.a = '=A1';
assert.deepEqual([...ctx.ds_rowNumbers(rows)], [1, 2, 3, 4, 5], '수식이 있으면 실제 순서');
assert.match(html, /: rowNumbers\[rowIdx\];/);
console.log('ds row number checks: OK');
assert.match(html, /<textarea class="ds-cat-name-input'/, '카테고리 행은 여러 줄 입력(#457)');
assert.match(html, /new ResizeObserver\(ds_positionFillHandle\)/, '칸이 커지면 선택 상자도 따라간다(#458)');
