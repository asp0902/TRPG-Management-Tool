// 아리안로드 소도구함(#497): 종별 도구·중량 1 아이템 중 고른 것을 5개까지 중량 0
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(html.slice(html.indexOf('function ar2eInt'), html.indexOf('function _ar2eAbilityMods')) + ';this.f={ar2eToolboxInfo,ar2eCarryTotals}', ctx);
const F = ctx.f;
const items = [
  { name: '《소도구함》', count: '1', weight: '1', kind: '도구' },
  { name: '로프', count: '2', weight: '1', kind: '도구', toolbox: true },
  { name: '랜턴', count: '4', weight: '1', kind: '도구', toolbox: true },
  { name: '침낭', count: '1', weight: '1', kind: '도구' },
  { name: '모험자 세트', count: '1', weight: '5', kind: '도구', toolbox: true },
  { name: '포션', count: '3', weight: '1', kind: '소모품', toolbox: true },
];
const tb = F.ar2eToolboxInfo({ items });
assert.deepEqual(tb.rows.map(r => r.name), ['로프', '랜턴', '침낭'], '조건(종별 도구·중량 1) 맞는 행만, 소도구함 자신 제외');
assert.equal(tb.used, 6); assert.equal(tb.free, 5, '5개까지');
const c = F.ar2eCarryTotals({ items }, 20);
assert.equal(c.carry, 2 + 4 + 1 + 5 + 3 - 5, '고른 도구 5개만 중량 0, 소도구함 자체도 중량 0(#500)');
assert.equal(F.ar2eToolboxInfo({ items: items.slice(1) }).free, 0, '소도구함 없으면 적용 안 함');
assert.equal(F.ar2eToolboxInfo({ items: [{ name: '소도구함', count: '0' }].concat(items.slice(1)) }).free, 0, '소도구함 개수 0');
assert.equal(F.ar2eToolboxInfo({ items }, it => it.name === '침낭' ? '소모품' : it.kind).rows.length, 2, '종별은 kindOf(데이터 시트)로도 판정');
assert.match(html, /kind: \/\^종별\$\/ \}/, '불러올 때 종별 저장');
console.log('arianrhod2e toolbox: ok');
