const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
// 글꼴 이름은 화면에서만 한국어, 저장 값은 원래 이름
const start = html.indexOf('const DEFAULT_FONTS'), end = html.indexOf('function prependRecentFont', start);
const ctx = {};
vm.runInNewContext(html.slice(start, end) + '\nthis.fontLabel = fontLabel; this.DEFAULT_FONTS = DEFAULT_FONTS; this.FONT_POOL = FONT_POOL;', ctx);
assert.equal(ctx.fontLabel('Nanum Myeongjo'), '나눔명조');
assert.equal(ctx.fontLabel("'NanumMyeongjo', serif"), '나눔명조');
assert.equal(ctx.fontLabel('없는 글꼴 X'), '없는 글꼴 X');
for (const name of [...ctx.DEFAULT_FONTS.map(font => font.name), ...ctx.FONT_POOL]) assert.match(ctx.fontLabel(name), /[가-힣]/, name);
assert.ok(ctx.DEFAULT_FONTS.some(font => font.val === "'Pretendard'"), '저장 값은 그대로');
console.log('font korean label checks: OK');
