const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
// #514: 기본 정보·클래스를 한 줄에 나란히
assert.match(html, /\{ id: 'basic', label: '기본 정보', row: 'top', columns: 4, fields: \[/);
assert.match(html, /\{ id: 'classes', label: '클래스', row: 'top', columns: 4, fields: \[/);
assert.match(html, /\.sh-section-row \{ display: flex;/);
assert.match(html, /class="sh-section-row" data-row=/);
assert.match(html, /\.sh-section-row > \* \{ flex: 0 0 auto; \}/);
console.log('arianrhod2e section row: ok');