// 모든 캐릭터 시트: 숫자 칸 ▲▼ 없음, 칸 좁게(#512)
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const has = s => assert.ok(html.includes(s), s);
has('.sh-sheet-content input[type="number"] { appearance: textfield; -moz-appearance: textfield; }');
has('.sh-sheet-content input[type="number"]::-webkit-inner-spin-button,\n.sh-sheet-content input[type="number"]::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }');
has('.sh-field-input[type="number"] { max-width: 88px; }');
has('.sh-repeat-table th.sh-num-col { width: 64px; }');
has(`return '<th' + (f.type === 'number' ? ' class="sh-num-col"' : '') + '>'`);
console.log('sheet number input: ok');
