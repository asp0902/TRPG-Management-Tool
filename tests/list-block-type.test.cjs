const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
// 목록 스타일은 formatBlock 으로 겹치지 않고 항목 안 제목을 바꾼다(#449)
assert.match(html, /if \(ce && tbApplyListBlockType\(ce, range, val\)\) \{/);
assert.match(html, /tbRemoveEmptyHeadings\(ce\);/);
const from = html.indexOf('function tocHeadingsInHtml');
const ctx = {};
vm.runInNewContext(html.slice(from, html.indexOf('\n}', from) + 2), ctx);
const rows = text => JSON.stringify(ctx.tocHeadingsInHtml(text).map(row => [row.level, row.text]));
assert.equal(rows('<h1><h2><ul><li>가</li></ul></h2></h1>'), '[[2,"가"]]', '겹친 제목은 안쪽 단계');
assert.equal(rows('<h1><h4>가</h4></h1>'), '[]', '안쪽이 부제목이면 목차에 없음');
assert.equal(rows('<ul><li><h3>가</h3></li></ul><h1>나</h1>'), '[[3,"가"],[1,"나"]]');
console.log('list block type checks: OK');
assert.match(html, /function tbNormalizeHeadings\(root\)/); assert.match(html, /tbNormalizeHeadings\(ce\);/, 'span 이 목록·제목을 감싼 구조는 바로 정리(#462)');
