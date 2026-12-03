const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');

assert.match(html, /id="app-page-tabs"[^>]*role="tablist"/, '열린 페이지 탭 목록이 필요합니다.');
assert.match(html, /function switchPage\(page\)[\s\S]*?ensureAppPageTab\(page\);[\s\S]*?renderAppPageTabs\(\);/, '페이지 전환 시 탭을 열고 활성 상태를 갱신해야 합니다.');
assert.match(html, /function closeAppPageTab\(page\)/, '페이지 탭 닫기 동작이 필요합니다.');
assert.match(html, /class="app-page-tab[\s\S]*?draggable="true"/, '페이지 탭은 드래그할 수 있어야 합니다.');
assert.match(html, /addEventListener\('dragstart'[\s\S]*?addEventListener\('drop'/, '페이지 탭 드래그 정렬 이벤트가 필요합니다.');
assert.match(html, /@media \(max-width: 900px\)[\s\S]*?#sidebar \{[\s\S]*?position: fixed;/, '태블릿 이하에서는 사이드바가 본문을 밀지 않아야 합니다.');
assert.match(html, /function syncSidebarForViewport\(event = compactSidebarMedia\)[\s\S]*?classList\.toggle\('collapsed', event\.matches\)/, '좁은 화면 진입 시 사이드바를 자동으로 접어야 합니다.');
assert.match(html, /function switchPage\(page\)[\s\S]*?closeSidebarOnCompactViewport\(\);/, '모바일에서 페이지 선택 후 사이드바를 닫아야 합니다.');

const pageHelpers = html.slice(html.indexOf("const CHARACTER_SHEET_PAGE_PREFIX"), html.indexOf('function loadOpenAppPages'));
assert.ok(pageHelpers.includes('function normalizeAppPages'), '열린 페이지 복원값 정규화 함수를 찾을 수 없습니다.');
const context = {
  CSS_MACRO_PAGE_LABELS: { script: 'SCRIPT', record: 'RECORD', rulebook: 'RULEBOOK', datasheet: 'DATA SHEET' },
};
vm.runInNewContext(`${pageHelpers}; result = normalizeAppPages(['record', 'record', 'unknown', 'datasheet', 'character-sheet:test-id', 'character-sheet:%', 'script']);`, context);
// 데이터 시트 탭도 남긴다: 열어 둔 시트는 부팅 때 DS_OPEN_KEY 로 복원하고, 없으면 그때 뺀다(#477)
assert.deepEqual(Array.from(context.result), ['record', 'datasheet', 'character-sheet:test-id', 'script']);
assert.match(html, /function openDataSheetEditor\(id\) \{[\s\S]*?localStorage\.setItem\(DS_OPEN_KEY, id\)/);
assert.match(html, /function closeDataSheetEditor\(\) \{[\s\S]*?localStorage\.removeItem\(DS_OPEN_KEY\)[\s\S]*?removeAppPageTab\('datasheet'\)/);
assert.match(html, /const dsOpenId = localStorage\.getItem\(DS_OPEN_KEY\); if \(findDataSheet\(dsOpenId\)\) \{ _dsEditId = dsOpenId;/);
assert.equal((html.match(/if \(page === 'datasheet'\) return !!findDataSheet\(_dsEditId\);/g) || []).length, 2, '부팅·가져오기 두 곳 모두 시트가 없으면 탭을 뺀다');
// 속성 창은 열린 편집기의 시트 id 를 지우지 않는다(닫은 뒤 탭을 누르면 룰북으로 튕기던 문제)
const modalFns = html.slice(html.indexOf('function openDataSheetModal('), html.indexOf('function deleteDataSheet(id) {'));
assert.ok(!modalFns.includes('_dsEditId') && modalFns.includes('_dsModalId = null;'));

const moveHelper = html.slice(html.indexOf('function moveAppPageTab'), html.indexOf('function renderAppPageTabs'));
const moveContext = {};
vm.runInNewContext(`
  let openAppPages = ['script', 'record', 'rulebook'];
  let saves = 0;
  let renders = 0;
  function saveOpenAppPages() { saves += 1; }
  function renderAppPageTabs() { renders += 1; }
  ${moveHelper}
  const changed = moveAppPageTab('rulebook', 'script');
  const unchanged = moveAppPageTab('rulebook', 'script');
  result = { pages: openAppPages, saves, renders, changed, unchanged };
`, moveContext);
assert.deepEqual(Array.from(moveContext.result.pages), ['rulebook', 'script', 'record']);
assert.deepEqual({ ...moveContext.result, pages: undefined }, {
  pages: undefined, saves: 1, renders: 1, changed: true, unchanged: false,
});
assert.match(html, /function openCharacterSheet\(id\)[\s\S]*?switchPage\(getCharacterSheetPageId\(id\)\)/, '캐릭터 시트는 앱 탭으로 열려야 합니다.');
assert.match(html, /function switchPage\(page\)[\s\S]*?renderCharacterSheetPage\(characterSheetId\)/, '캐릭터 시트 탭 전환 시 시트를 렌더링해야 합니다.');

const labelFn = html.slice(html.indexOf('function getAppPageLabel'), html.indexOf('function normalizeAppPages'));
const labelContext = {};
vm.runInNewContext(`
  const CSS_MACRO_PAGE_LABELS = { script: 'SCRIPT', record: 'RECORD' };
  function getRecordTimelineIdFromPage() { return null; }
  function getCharacterSheetIdFromPage() { return null; }
  let open = { title: '내 시나리오' };
  function cur() { return open; }
  function getScenarioListTitle(s) { return s.title; }
  ${labelFn}
  const withScenario = getAppPageLabel('script');
  open = null;
  result = { withScenario, without: getAppPageLabel('script'), other: getAppPageLabel('record') };
`, labelContext);
assert.deepEqual({ ...labelContext.result }, { withScenario: '내 시나리오', without: 'SCRIPT', other: 'RECORD' }, '시나리오가 열리면 SCRIPT 탭 라벨은 시나리오 제목이어야 합니다.');
assert.match(html, /function updateScriptTopbarTitle\(\) \{\s*try \{ renderAppPageTabs\(\)/, '시나리오 전환·제목 변경 시 탭 라벨을 갱신해야 합니다.');

console.log('app page tab checks: OK');
