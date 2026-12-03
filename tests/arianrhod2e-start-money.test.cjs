// 아리안로드 2E 시작 소지금 500G(#475): 새 시트 시작값, 기존 시트는 빈 소지금만 채움
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.match(html, /\{ id: 'money', label: '시작 소지금 \(G\)', type: 'text', initial: AR2E_START_MONEY \}/);
const ctx = {};
vm.createContext(ctx);
vm.runInContext([cut("const AR2E_START_MONEY", 'const SHEET_TEMPLATES'), cut('function initSheetData', '\n}\n') + '\n}', cut('function ar2eFillStartMoney', 'function normalizeCharacterSheets')].join('\n') + ';this.START=AR2E_START_MONEY', ctx);
assert.equal(ctx.START, '500');
const tpl = { sections: [{ id: 'wealth', fields: [{ id: 'money', type: 'text', initial: '500' }, { id: 'guildFund', type: 'text' }] }] };
assert.deepEqual(JSON.parse(JSON.stringify(ctx.initSheetData(tpl, '', '', '').wealth)), { money: '500', guildFund: '' });
const fill = (data, key = 'arianrhod2e') => { const s = { templateKey: key, data }; ctx.ar2eFillStartMoney(s); return s.data; };
assert.equal(fill({ wealth: { money: '' } }).wealth.money, '500');
assert.equal(fill({ wealth: { money: '  ' } }).wealth.money, '500');
assert.equal(fill({}).wealth.money, '500');
assert.equal(fill({ wealth: { money: '120' } }).wealth.money, '120', '쓴 값은 그대로');
assert.equal(fill({ wealth: { money: '0' } }).wealth.money, '0', '0G 는 그대로');
assert.equal(fill({ wealth: { money: '' } }, 'coc7e').wealth.money, '', '다른 시트는 그대로');
console.log('arianrhod2e start money: ok');
