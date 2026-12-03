// 아리안로드 무기/방어구/장신구 ← 「아이템」 데이터 시트 중 시트명에 무기·방어구·장신구(#501)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.ok(html.includes('data-names="weapons" onfocus="ar2eAttachNameList(this)"'), '장비명 칸 자동완성');
const ctx = { ds_isDataRow: r => !r.isCategory && !r.isMemo };
vm.createContext(ctx);
vm.runInContext(cut('function _ar2eNormName', 'function _ar2eLookupSkill') + cut('function _ar2eItemNameCol', 'function ar2eAttachNameList') + cut('var AR2E_ITEM_COLS', 'function applyArianrhod2eItemLookupOnEnter'), ctx);
const sheet = (name, colNames, rows) => ({ name, columns: colNames.map((n, i) => ({ id: 'c' + i, name: n })), rows: rows.map(v => ({ cells: Object.fromEntries(v.map((x, i) => ['c' + i, x])) })) });
const dataSheets = [{ title: '아이템', sheets: [
  sheet('무기-타격', ['명칭', '종별', '레벨', '중량', '명중 수정', '공격력', '행동 수정', '사거리', '장비 부위', '가격', '효과·해설'], [['스태프', '타격', '1', '5', '-1', '+2', '±0', '지근', '양손', '40', '패시브.']]),
  sheet('방어구-머리', ['명칭', '종별', '레벨', '중량', '회피 수정', '물리 방어력', '마법 방어력', '이동 수정', '장비 부위', '가격', '클래스 제한', '효과·해설'], [['헬름', '방어구', '1', '3', '-1', '+2', '±0', '±0', '머리', '100', 'W', '투구.']]),
  sheet('장신구', ['명칭', '종별', '레벨', '중량', '가격', '효과·해설'], [['그리모어', '장신구', '1', '1', '200', '마술서.']]),
  sheet('도구표', ['명칭', '종별', '레벨', '중량', '가격', '효과·해설'], [['로프', '도구', '', '1', '10', '']]),
] }];
const look = n => JSON.parse(JSON.stringify(ctx.ar2eLookupWeapon(n, dataSheets)));
assert.deepEqual(look('스태프'), { type: '타격', part: '양손', weight: '5', hit: '-1', attack: '2', act: '0', range: '지근', price: '40', effect: '패시브.' });
assert.deepEqual(look('헬름'), { type: '방어구', part: '머리', weight: '3', evasion: '-1', phyDef: '2', magDef: '0', move: '0', price: '100', effect: '투구.' });
assert.equal(look('그리모어').part, '장신구', '장신구 시트는 부위 칸이 없어도 장신구');
assert.equal(ctx.ar2eLookupWeapon('로프', dataSheets), null, '도구표는 장비 대상 아님');
assert.deepEqual(Array.from(ctx.ar2eDataNames('weapons', dataSheets)), ['스태프', '헬름', '그리모어']);
assert.equal(ctx.ar2eDataNames('items', dataSheets).length, 4, '아이템 칸 목록은 그대로 전체');
console.log('arianrhod2e weapon lookup: ok');
