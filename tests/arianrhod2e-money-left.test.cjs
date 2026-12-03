// 아리안로드 남은 소지금 = 소지금 − 아이템 가격×개수(#487), 개수 비면 0(#496)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cut('function ar2eInt', '\n') + '\n' + cut('function ar2eMoneyTotals', 'function ar2eDash'), ctx);
const m = ctx.ar2eMoneyTotals({ wealth: { money: '500' }, items: [{ price: '10', count: '2' }, { price: '30G' }, { price: '' }, null] });
assert.deepEqual(JSON.parse(JSON.stringify(m)), { money: 500, spent: 20, left: 480 });
assert.equal(ctx.ar2eMoneyTotals({ wealth: { money: '20' }, items: [{ price: '15', count: '2' }] }).left, -10, '모자라면 음수');
assert.equal(ctx.ar2eMoneyTotals({}).left, 0);
// 무기·방어구·장신구 가격도 뺌(#506): 한 줄 = 1개, 장착 여부 무관, 빈칸 0
const w = ctx.ar2eMoneyTotals({ wealth: { money: '500' }, items: [{ price: '10', count: '2' }], weapons: [{ price: '40' }, { price: '120G', equipped: false }, { price: '' }, null] });
assert.deepEqual(JSON.parse(JSON.stringify(w)), { money: 500, spent: 180, left: 320 });
assert.match(html, /if \(secId === 'weapons'\) return '<div class="sh-ar2-summary">' \+ span\('weapon'\) \+ span\('money'\)/, '장비 칸에도 남은 소지금');
assert.match(html, /if \(secId === 'wealth'\) return '<div class="sh-ar2-summary">' \+ span\('money'\)/);
assert.match(html, /tpl\.key === 'arianrhod2e' && sec\.id === 'wealth' \? ar2eSummaryHtml/);
console.log('arianrhod2e money left: ok');
