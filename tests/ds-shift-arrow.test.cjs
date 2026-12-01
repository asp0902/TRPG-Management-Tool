// Shift+방향키 범위 선택(#468): 숨긴 열·카테고리 행 건너뛰기, 줄이기, 병합, 가장자리
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = name => { const i = html.indexOf('function ' + name + '('); return html.slice(i, html.indexOf('\n}\n', i) + 3); };
const ds = { rows: [{}, { isCategory: true }, {}, {}], columns: [{ id: 'a' }, { id: 'h', hidden: true }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
let merges = {};
const ctx = { _dsEditId: 1, _dsActiveCellRowIdx: 0, _dsActiveCellColId: 'a', _dsSelectedCellRange: null, findDataSheet: () => ds, ds_isDataRow: r => !!r && !r.isCategory, ds_visibleRows: () => ds.rows.map(() => true), ds_activeMerges: () => Object.keys(merges), ds_mergeMap: () => ({ anchors: merges }), ds_revealCell() {}, ds_focusCell: () => true,
  ds_setSelectedCellRange: (a, b, c, d) => { ctx._dsSelectedCellRange = { startRowIdx: a, startColId: b, endRowIdx: c, endColId: d }; } };
vm.createContext(ctx);
vm.runInContext(['ds_getColumnIndex', 'ds_getSelectedCellRangeInfo', 'ds_mergeExpand', 'ds_findNextDataRowIdx', 'ds_extendCellRange'].map(cut).join('\n'), ctx);
const go = (r, c) => ctx.ds_extendCellRange(0, 'a', r, c), end = () => ctx._dsSelectedCellRange.endRowIdx + ctx._dsSelectedCellRange.endColId;
assert.ok(go(0, 1)); assert.equal(end(), '0b', '숨긴 열 건너뜀');
assert.ok(go(1, 0)); assert.equal(end(), '2b', '카테고리 행 건너뜀');
assert.ok(go(-1, 0)); assert.equal(end(), '0b', '되돌리면 줄어듦');
assert.equal(go(-1, 0), false); assert.equal(end(), '0b', '가장자리에서는 그대로');
assert.equal(ctx._dsSelectedCellRange.startColId, 'a');
merges = { '0:2': { rs: 1, cs: 2 } };
ctx._dsSelectedCellRange = null; go(0, 1); go(0, 1);
assert.equal(end(), '0d', '병합은 한 칸처럼 지나감');
assert.match(html, /e\.shiftKey && !e\.altKey && \['ArrowDown'/);
console.log('ds shift arrow: ok');
