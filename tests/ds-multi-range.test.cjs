const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const pick = name => { const i = html.indexOf('function ' + name + '('); assert.ok(i > 0, name); return html.slice(i, html.indexOf('\n}', i) + 2); };
// 떨어진 칸 선택(#459): 더하기·빼기·중복 없음
const ds = { columns: ['a', 'b', 'c'].map(id => ({ id })), rows: [{}, {}, { isCategory: true }, {}] };
const ctx = {
  findDataSheet: () => ds, ds_isDataRow: row => !row.isCategory, ds_visibleRows: () => [true, true, true, true],
  ds_getColumnIndex: (d, id) => d.columns.findIndex(c => c.id === id), ds_refreshRowSelectionUi() {}, ds_updateFormatToolbarState() {}, ds_beginCellRangeDrag() {},
};
vm.createContext(ctx);
vm.runInContext('var _dsEditId = 1, _dsSelectedCellRange = null, _dsExtraRanges = [], _dsActiveCellRowIdx = 0, _dsActiveCellColId = "a", _dsSelectedRowIdxs = [], _dsSelectedColIds = [], DS_ROW_COL = "__row";'
  + 'function ds_focusCell(i, c) { _dsActiveCellRowIdx = i; _dsActiveCellColId = c; _dsSelectedCellRange = null; _dsExtraRanges = []; }'
  + 'function ds_getActiveCellContext() { return { rowIdx: _dsActiveCellRowIdx, colId: _dsActiveCellColId, row: {} }; }'
  + ['ds_extraRangeInfos', 'ds_withExtraCells', 'ds_addRangeStart', 'ds_getSelectedCellRangeInfo', 'ds_getTextAlignTargetCells', 'ds_isCellRangeSelected'].map(pick).join('\n')
    .replace(/function ds_extraRangeInfos[^\n]*\n[^]*?(?=function ds_withExtraCells)/, html.match(/function ds_extraRangeInfos[^\n]*/)[0] + '\n'), ctx);
const cells = () => ctx.ds_getTextAlignTargetCells(ds).map(c => c.rowIdx + c.colId).join();
assert.equal(cells(), '0a');
ctx.ds_addRangeStart({}, 1, 'c'); assert.equal(cells(), '1c,0a');
ctx._dsSelectedCellRange = { startRowIdx: 0, startColId: 'b', endRowIdx: 3, endColId: 'c' };
assert.equal(cells(), '0b,0c,1b,1c,3b,3c,0a', '카테고리 행 제외, 겹친 칸 한 번');
assert.equal(ctx.ds_isCellRangeSelected(ds, 0, 'a'), true);
assert.equal(ctx.ds_isCellRangeSelected(ds, 3, 'a'), false);
ctx._dsSelectedCellRange = null;
ctx.ds_addRangeStart({}, 3, 'b'); assert.equal(cells(), '3b,0a,1c');
ctx.ds_addRangeStart({}, 0, 'a'); assert.equal(cells(), '1c,3b'.split(',').reverse().join(), '다시 누르면 빠진다');
console.log('ds multi range checks: OK');
