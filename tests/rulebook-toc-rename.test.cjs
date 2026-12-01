const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const extract = name => html.match(new RegExp(`function ${name}\\([^]*?\\n\\}`))[0];
const entry = { id: 'toc', title: 'Before', targetBlockId: 'block' };
let menu, saved = 0;
const context = {
  curRb: () => ({}), normalizeRbChapterEntries: () => [entry],
  rbGetPreviousVisibleParentCandidate: () => null, rbTocEntryBlockName: () => '', rbTocNameText: value => value,
  tbShowCtxMenu: (x, y, items) => { menu = items; },
  prompt: () => ' After ', commitRulebookHistory: () => {},
  persist: () => saved++, renderRbChapterList: () => {},
};
vm.createContext(context);
vm.runInContext(extract('rbRenameChapterPrompt') + '\n' + extract('rbOpenChapterCtxMenu'), context);
context.rbOpenChapterCtxMenu({ preventDefault() {}, stopPropagation() {} }, 'toc');
menu.find(item => item.label === '이름 변경').action();
assert.equal(entry.title, 'After');
assert.equal(entry.targetBlockId, 'block');
assert.equal(saved, 1);
context.prompt = () => null;
context.rbRenameChapterPrompt('toc');
assert.equal(saved, 1);

// 본문을 따라 바뀌는 이름(#452): 직전 본문과 같던 이름만
const names = { b1: '가', b2: '나' };
const list = [
  { id: 'c', blocks: ['b1', 'b2'] }, { id: 't1', title: '가', targetBlockId: 'b1' }, { id: 't2', title: '내 이름', targetBlockId: 'b2' },
];
let persisted = 0;
const sync = {
  rulebookHistoryApplying: false, rulebookHistory: new Map(), currentRulebookId: 'r', currentChapterId: 'c', persist: () => persisted++, extractBlockPlainText: value => value,
  getScriptBlockTreeItems: ids => ids.map(id => ({ id, content: names[id] })),
  tocBlockOutline: () => [], rbGetTocTitleFromBlock: block => block.content,
};
vm.createContext(sync);
vm.runInContext('var _rbTocNames = new Map();' + extract('rbTocBlockNames') + '\n' + html.match(/function rbTocNameText.*/)[0] + '\n' + extract('rbSyncTocNames'), sync);
const step = (b1, b2) => { names.b1 = b1; names.b2 = b2; sync.rbSyncTocNames(list); return [list[1].title, list[2].title].join(); };
assert.equal(step('가', '나'), '가,내 이름');
assert.equal(persisted, 0);
assert.equal(step('가다', '나다'), '가다,내 이름');
assert.equal(step('', ''), '가다,내 이름', '지우는 중에는 그대로');
assert.equal(step('새 제목', '라'), '새 제목,내 이름');
list[1].title = '직접 지음';
assert.equal(step('또', '라'), '직접 지음,내 이름');
assert.equal(persisted, 2);
console.log('toc name sync checks: OK');
