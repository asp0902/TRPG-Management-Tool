// 아리안로드 능력치 표: 이름칸·숫자칸 13칸 같은 너비, 가로 스크롤 없음(#503)
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const row = html.match(/\.sh-ar2-ability-row \{[^}]*\}/)[0];
assert.match(row, /grid-template-columns: repeat\(13, minmax\(0, 1fr\)\);/);
assert.match(row, /gap: 4px;/, '묶음 안 간격(4px)과 같아야 칸 너비가 같음');
assert.ok(!/min-width: 1060px/.test(html), '최소 너비 없음');
assert.match(html, /\.sh-ar2-abilities-scroll \{ padding-bottom: 2px; \}/, 'overflow-x 없음');
assert.match(html, /\.sh-ar2-ability-group\.base, \.sh-ar2-ability-head:nth-child\(2\) \{ grid-column: span 5; \}/);
assert.match(html, /\.sh-ar2-ability-group\.class, \.sh-ar2-ability-group\.final, \.sh-ar2-ability-head:nth-child\(4\), \.sh-ar2-ability-head:nth-child\(7\) \{ grid-column: span 2; \}/);
// 머리글 순서: 빈칸, 기본치(5), 보너스(1), 클래스(2), 스킬(1), 기타(1), 능력치(2) = 13
assert.match(html, /\+ '<div><\/div>'\n    \+ headerGroupHtml\('base'[^\n]*\n    \+ headerGroupHtml\('bonus'[^\n]*\n    \+ headerGroupHtml\('class'[^\n]*\n    \+ headerGroupHtml\('skill'[^\n]*\n    \+ headerGroupHtml\('other'[^\n]*\n    \+ headerGroupHtml\('final'/);
console.log('arianrhod2e ability grid: ok');
