// 아리안로드 라이프 패스: 출신·경위·목적 한 줄(#502), 운명은 다음 줄 전체
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
assert.match(html, /\{ id: 'personalLifepath', label: '라이프 패스', columns: 3, fields: \[/);
assert.match(html, /\{ id: 'destiny', label: '운명', type: 'textarea', autoGrow: true \},/);
console.log('arianrhod2e lifepath row: ok');
// 클래스가 라이프 패스보다 위(#504)
const ar = html.slice(html.indexOf("key: 'arianrhod2e'"));
assert.ok(ar.indexOf("{ id: 'classes'") < ar.indexOf("{ id: 'personalLifepath'") && ar.indexOf("{ id: 'personalLifepath'") < ar.indexOf("{ id: 'growthLog'"));
console.log('arianrhod2e classes before lifepath: ok');
