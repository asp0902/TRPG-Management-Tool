const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
// 글머리 붙은 제목 아래 블록 정렬·Tab 폭·목차 단계
assert.match(html, /function syncBulletFollowIndent\(\)[\s\S]*?block-divider[\s\S]*?classList\.toggle\('bullet-follow', offset > 0\)/);
assert.match(html, /\.block\.bullet-follow \{ margin-left: var\(--bullet-follow\) !important; width: calc\(100% - var\(--bullet-follow\)\) !important; \}/);
assert.ok(html.includes("const TB_INDENT_UNIT = '" + String.fromCharCode(92) + "u2002';"));
assert.equal(html.split('const indentUnit = TB_INDENT_UNIT;').length, 3);
assert.match(html, /\(level - top\) \* 10/);
console.log('bullet follow indent checks: OK');
assert.match(html, /function rowsBefore\(limit\)[\s\S]*?rows\[0\]\.at < limit/, '목차 제목은 본문 순서대로 블록 링크 항목 사이에');
assert.match(html, /if \(tbIndentBulletHeading\(target, listRange/, '제목류 글머리 Tab 은 목록 단계를 바꾼다(#455)');
assert.match(html, /:has\(> br:only-child\)[^{]*\{ margin-top: 0\.06em !important; margin-bottom: 0\.06em !important; \}/, '빈 제목 커서 세로 가운데(#456)');
