// 아리안로드 무기/방어구/장신구 표: 부위·종별도 중량 등과 같은 64px(#508)
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const W = '.sh-repeat-table[data-template-key="arianrhod2e"][data-section-id="weapons"]';
const has = s => assert.ok(html.includes(s), s);
has(W + ' td:nth-child(n+2):nth-child(-n+12) { width: 64px; }');
assert.ok(!html.includes(W + ' td:nth-child(2) { width: 84px; }'), '부위 84px 없음');
has(W + ' td:nth-child(2) select { padding-left: 4px; padding-right: 14px;');
console.log('arianrhod2e weapon cols: ok');
// 장비명(1)·효과(15) 빼고 2~14칸 값 가운데(#509)
has(W + ' td:nth-child(n+2):nth-child(-n+14) :is(input, select) { text-align: center; text-align-last: center; }');
console.log('arianrhod2e weapon center: ok');
