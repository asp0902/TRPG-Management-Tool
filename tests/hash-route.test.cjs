const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const start = html.indexOf('let routeReady = false');
const code = html.slice(start, html.indexOf('syncSidebarForViewport();', start));
assert.ok(start > 0 && code.includes('function routeStart()'));
assert.match(html, /bootstrapApp\(\)\.then\(routeStart\)/);

// 주소 ↔ 화면, 뒤로·앞으로, 기록 1개, 사라진 항목, 열린 창
const entries = ['']; let at = 0, popstate = null, modal = false; const toasts = [];
const ctx = {
  window: null, queueMicrotask, console, currentPage: 'script', currentRulebookId: null, currentRulebookTocId: null, currentChapterId: null, _dsEditId: null,
  state: { currentId: null, scenarios: [{ id: 's/1' }], rulebooks: [{ id: 'r1' }] }, tab: 'info', detached: '',
  multiWin: { detachedPage: '' }, isCharacterSheetPopupMode: () => false, showToast: text => toasts.push(text),
  document: { querySelector: () => modal ? {} : null, activeElement: null },
  location: { get hash() { return entries[at]; } },
  history: {
    pushState(a, b, hash) { entries.splice(++at, Infinity, hash); },
    replaceState(a, b, hash) { entries[at] = hash; },
  },
};
ctx.window = ctx; ctx.globalThis = ctx;
ctx.addEventListener = (type, fn) => { popstate = fn; };
vm.createContext(ctx);
vm.runInContext(`
  function normalizeAppPages(pages) { return pages.filter(p => ['script', 'rulebook', 'music'].includes(p)); }
  function cur() { return state.scenarios.find(s => s.id === state.currentId); }
  function getActiveTab() { return tab; }
  function findDataSheet(id) { return id === 'd1' ? {} : null; }
  function switchPage(page) { currentPage = page; }
  function select(id, t = 'info') { state.currentId = id; switchTab(t); }
  function switchTab(t) { tab = t; }
  function showEmptyState() {}
  function goScriptHome() { state.currentId = null; showEmptyState(); }
  function openRulebookDetail(id) { currentRulebookId = id; rbSelectChapter('c1'); }
  function closeRulebookDetail() { currentRulebookId = currentRulebookTocId = currentChapterId = null; }
  function rbSelectChapter(id) { currentRulebookTocId = currentChapterId = id; }
  function rbDeleteChapter() {}
  function tbCloseCtxMenu() {}
  function saveRulebookEditor() {}
  function openDataSheetEditor(id) { _dsEditId = id; switchPage('datasheet'); }
  ${code}
`, ctx);
const tick = () => new Promise(resolve => setTimeout(resolve));
const go = delta => { at += delta; popstate(); };
(async () => {
  ctx.routeStart();
  assert.equal(entries.join(), '#/script');
  for (const act of ['select("s/1")', 'switchTab("body")', 'switchPage("rulebook"); openRulebookDetail("r1")', 'rbSelectChapter("c2")', 'openDataSheetEditor("d1")', 'switchPage("datasheet")']) {
    vm.runInContext(act, ctx); await tick();
  }
  const expected = ['#/script', '#/script/s%2F1/info', '#/script/s%2F1/body', '#/rulebook/r1/c1', '#/rulebook/r1/c2', '#/datasheet/d1'];
  assert.deepEqual(entries, expected);
  for (const delta of [-1, 1]) for (let i = 0; i < 5; i++) { go(delta); await tick(); assert.equal(ctx.routeHash(), entries[at]); }
  assert.deepEqual(entries, expected, '이동만으로 기록이 늘지 않는다');
  modal = true; go(-1);
  assert.equal(ctx.routeHash(), '#/datasheet/d1'); assert.equal(entries[at], '#/datasheet/d1'); assert.equal(toasts.length, 1);
  modal = false;
  ctx.state.rulebooks = []; go(-1); go(-1);
  assert.equal(entries[at], '#/rulebook', '사라진 룰북은 목록으로');
  for (const bad of ['', '#x', '#/nope', '#/%E0%A4%A']) assert.equal(ctx.routeParse(bad), null);
  console.log('hash route checks: OK');
})().catch(error => { console.error(error); process.exit(1); });
