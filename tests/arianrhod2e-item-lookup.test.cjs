// 아리안로드 2E 아이템 칸 ← 「아이템」 데이터 시트(#476): 품명 = 명칭, 레벨·가격·중량·비고(효과·해설)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.ok(html.includes("sec.id === 'items' && f.id === 'name'") && html.includes('applyArianrhod2eItemLookupOnEnter(event,'));
const ctx = { ds_isDataRow: r => !r.isCategory && !r.isMemo };
vm.createContext(ctx);
vm.runInContext(cut('function _ar2eNormName', 'function _ar2eLookupSkill') + cut('function _ar2eItemNameCol', 'function ar2eAttachNameList') + cut('var AR2E_ITEM_COLS', 'function applyArianrhod2eItemLookupOnEnter'), ctx);
const cols = ['명칭', '종별', '레벨', '중량', '가격', '효과·해설'].map((name, i) => ({ id: 'c' + i, name }));
const row = (...v) => ({ cells: Object.fromEntries(v.map((x, i) => ['c' + i, x])) });
const dataSheets = [
  { title: '스킬 데이터', sheets: [{ columns: cols, rows: [row('포션', '', '9', '9', '9', '스킬 시트')] }] },
  { title: '아이템', sheets: [
    { name: '장신구', columns: cols, rows: [{ isCategory: true, cells: { c0: '포션' } }, row('그리모어', '장신구', '1', '1', '200', '패시브.'+String.fromCharCode(10)+'마법 대미지 +1')] },
    { name: '도구표', columns: cols, rows: [row('포션', '', '', '1', '30', 'HP 회복'), row('강산병', '', '', '', '', '')] },
  ] },
];
const look = n => JSON.parse(JSON.stringify(ctx.ar2eLookupItem(n, dataSheets)));
assert.deepEqual(look('그리모어'), { kind: '장신구', level: '1', price: '200', weight: '1', note: '패시브. 마법 대미지 +1' });
assert.deepEqual(look(' 포 션 '), { price: '30', weight: '1', note: 'HP 회복' }, '공백 무시, 아이템 시트만, 분류 행 제외, 빈칸은 넣지 않음');
assert.deepEqual(look('강산병'), {});
assert.equal(ctx.ar2eLookupItem('없는 것', dataSheets), null);
assert.equal(ctx.ar2eLookupItem('', dataSheets), null);
// 자동완성 목록(#478): 아이템 = 「아이템」 시트 모든 탭의 명칭(분류 행·빈칸·중복 제외), 스킬 = 스킬 시트의 이름 열
assert.deepEqual(Array.from(ctx.ar2eDataNames('items', dataSheets)), ['그리모어', '포션', '강산병']);
ctx.state = { dataSheets: [{ title: '스킬 데이터', sheets: [{ columns: [{ id: 'a', name: '스킬명' }, { id: 'b', name: 'SL' }], rows: [{ cells: { a: '《올라운드》' } }, { isMemo: true, cells: { a: '메모' } }, { cells: { a: '《올라운드》' } }, { cells: { a: '《캐스트》' } }] }] }] };
assert.deepEqual(Array.from(ctx.ar2eDataNames('skills')), ['《올라운드》', '《캐스트》']);
assert.equal(html.split('data-names="skills" onfocus="ar2eAttachNameList(this)"').length - 1, 2, '스킬 이름 칸 두 화면 모두');
assert.ok(html.includes('data-names="items" onfocus="ar2eAttachNameList(this)"'));
// 앱 자체 목록(#479): 공백·《》 무시, 앞부분 일치 먼저
const names = ['포션', '하이 포션', '모험자 세트', '《포션 피처》'];
assert.deepEqual(Array.from(ctx.ar2eFilterNames(names, '포 션')), ['포션', '《포션 피처》', '하이 포션']);
assert.deepEqual(Array.from(ctx.ar2eFilterNames(names, '세트')), ['모험자 세트']);
assert.equal(ctx.ar2eFilterNames(names, '').length, 4);
assert.ok(!html.includes("'ar2e-names-' + kind"), '스킬·아이템은 브라우저 기본 목록을 쓰지 않음');
assert.match(html, /\{ id: 'name', label: '품명', type: 'text' \},\s*\{ id: 'count', label: '개수', type: 'number' \},[^]*?\{ id: 'level', label: '레벨'/, '개수는 품명 옆(#483)');
console.log('arianrhod2e item lookup: ok');
// 종별 칸: 개수와 레벨 사이(#511), 품명 120px
assert.match(html, /\{ id: 'count', label: '개수', type: 'number' \},\n\s*\{ id: 'kind', label: '종별', type: 'text' \},[^\n]*\n\s*\{ id: 'level', label: '레벨'/);
assert.match(html, /\[data-section-id="items"\] th:nth-child\(2\) \{ width: 120px; \}/);
console.log('arianrhod2e item kind col: ok');
