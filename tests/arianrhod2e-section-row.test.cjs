const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
// #514: 기본 정보·클래스를 한 줄에 나란히
assert.match(html, /\{ id: 'basic', label: '기본 정보', row: 'top', columns: 4, fields: \[/);
assert.match(html, /\{ id: 'classes', label: '클래스', row: 'top', columns: 4, fields: \[/);
assert.match(html, /\.sh-section-row \{ display: flex;/);
assert.match(html, /class="sh-section-row" data-row=/);
assert.match(html, /\.sh-section-row > \* \{ flex: 0 0 auto; \}/);
// #515: 전투 섹션 순서·row
const _a = html.slice(html.indexOf("key: 'arianrhod2e'"));
const _s = _a.slice(0, _a.indexOf('weapons'));
const _ids = [...html.slice(html.indexOf("key: 'arianrhod2e'")).matchAll(/^\s{6}\{ id: '(\w+)'/gm)].map(m => m[1]);
const _i = _ids.indexOf('combatTotals');
assert.deepStrictEqual(_ids.slice(_i, _i + 4), ['combatTotals', 'modifiers', 'combat', 'specialChecks']);
for (const id of ['combatTotals', 'modifiers', 'combat']) assert.match(_a, new RegExp("\\{ id: '" + id + "', label: '[^']*', row: 'combat'"));
assert.ok(html.includes('.sh-section-row[data-row="combat"] > :first-child { flex-grow: 2; }'));
assert.ok(html.includes('.sh-section-row .sh-ar2-vitals { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }'));
console.log('arianrhod2e section row: ok');