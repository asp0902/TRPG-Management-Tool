// 휴대 중량 괄호 설명(근력 기본치 + …)은 회색·보통 굵기(#507)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
assert.match(html, /\.sh-ar2-sum-note \{ color: #888; font-weight: 400; \}/);
assert.match(html, /carry: \{ text: '휴대 중량 ' \+ carry\.carry \+ ' \/ ' \+ carry\.limit, note: /);
assert.match(html, /el\.innerHTML = _ar2eSumInner\(t\[key\]\)/);
const ctx = { esc: s => String(s).replace(/</g, '&lt;') }; vm.createContext(ctx);
vm.runInContext(html.match(/function _ar2eSumInner[^\n]*/)[0], ctx);
assert.equal(ctx._ar2eSumInner({ text: '휴대 중량 2 / 16', note: ' (근력 기본치 + 백팩 5)' }), '휴대 중량 2 / 16<span class="sh-ar2-sum-note"> (근력 기본치 + 백팩 5)</span>');
assert.equal(ctx._ar2eSumInner({ text: 'SL <8>' }), 'SL &lt;8>');
console.log('arianrhod2e carry note: ok');
