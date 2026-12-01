const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const from = html.indexOf('function rbDeleteChapter(');
const code = html.slice(from, html.indexOf('\nfunction ', from + 10));
// 목차 항목(원본 블록 링크)을 지우면 하위 항목이 그 자리·단계를 이어받는다(#438).
const rb = { chapters: [
  { id: 'c', parentId: '' }, { id: 'a', parentId: 'c', targetBlockId: 'ba' }, { id: 'b', parentId: 'c', targetBlockId: 'bb' },
  { id: 'a1', parentId: 'a', targetBlockId: 'b1' }, { id: 'a11', parentId: 'a1', targetBlockId: 'b2' }, { id: 'a2', parentId: 'a' },
] };
const context = {
  curRb: () => rb, normalizeRbChapterEntries: r => r.chapters, confirm: () => true,
  currentRulebookTocId: 'a', currentChapterId: 'c', commitRulebookHistory() {}, persist() {}, renderRbChapterList() {},
};
vm.runInNewContext(code + '\nrbDeleteChapter("a");', context);
assert.equal(rb.chapters.map(c => c.id + '<' + c.parentId).join(' '), 'c< a1<c a2<c b<c a11<a1');
assert.equal(context.currentRulebookTocId, 'c');
assert.match(html, /\.rb-toc-heading \{ display: block; flex-shrink: 0;/, '목차가 길어도 제목 줄이 눌리지 않아야 한다.');
console.log('rulebook toc delete checks: OK');
