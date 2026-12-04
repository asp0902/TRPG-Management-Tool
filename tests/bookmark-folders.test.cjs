const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');

assert.match(html, /const APP_STATE_KNOWN_KEYS = \[[^\]]*'bookmarkFolders'/);
assert.match(html, /const IMPORT_COLLECTION_KEYS = \[[^\]]*'bookmarkFolders'/);
assert.match(html, /const MULTI_WIN_KEYS = \[[^\]]*'bookmarkFolders'/);

const getSidebarFoldersSrc = html.slice(html.indexOf('function getSidebarFolders('), html.indexOf('function getFolderById('));
assert.match(getSidebarFoldersSrc, /page === 'bookmark'[\s\S]*state\.bookmarkFolders/);

const normalizeBookmarkSrc = html.slice(html.indexOf('function normalizeBookmarkRecord('), html.indexOf('function normalizeSidebarState('));
assert.match(normalizeBookmarkSrc, /folderId:\s*typeof input\?\.folderId === 'string' \? input\.folderId : ''/);

assert.match(html, /id="bookmark-folderbar"/);
assert.match(html, /id="bookmark-folder"/);
assert.match(html, /function deleteBookmarkFolder\(/);
assert.match(html, /function moveBookmarkToFolder\(/);

const folderFiltersSrc = html.slice(html.indexOf('function renderBookmarkFolderFilters('), html.indexOf('function setBookmarkFolderFilter('));
assert.match(folderFiltersSrc, /label: '모든 폴더'/);
assert.match(folderFiltersSrc, /<i class="fa-solid fa-folder" aria-hidden="true"><\/i> /);

// 동작 검증: moveBookmarkToFolder, deleteBookmarkFolder, getVisibleBookmarks 폴더 필터
const helperSrc = html.slice(html.indexOf('function deleteBookmarkFolder('), html.indexOf('function renderBookmarkSidebar('));
const ctx = {
  state: {
    bookmarkFolders: [{ id: 'f1', name: '룰', collapsed: true }, { id: 'f2', name: '지도', collapsed: false }],
    bookmarks: [
      { id: 'b1', title: '가', url: '', tags: [], folderId: 'f1' },
      { id: 'b2', title: '나', url: '', tags: [], folderId: '' },
      { id: 'b3', title: '다', url: '', tags: [], folderId: 'f2' },
    ],
  },
  activeBookmarkTag: 'all',
  activeBookmarkFolder: 'all',
  normalizeCssMacroTags: t => t || [],
  document: { getElementById: () => ({ value: '' }) },
  saves: 0,
  renders: 0,
  getFolderById(id) { return ctx.state.bookmarkFolders.find(f => f.id === id) || null; },
  getBookmarkById(id) { return ctx.state.bookmarks.find(b => b.id === id) || null; },
  confirm: () => true,
  persist() { ctx.saves += 1; },
  renderBookmarkPage() { ctx.renders += 1; },
};
vm.createContext(ctx);
vm.runInContext(helperSrc, ctx);

assert.deepEqual(Array.from(ctx.getVisibleBookmarks(), b => b.id), ['b1', 'b2', 'b3']);
ctx.activeBookmarkFolder = 'f1';
assert.deepEqual(Array.from(ctx.getVisibleBookmarks(), b => b.id), ['b1']);
ctx.activeBookmarkFolder = 'none';
assert.deepEqual(Array.from(ctx.getVisibleBookmarks(), b => b.id), ['b2']);

ctx.moveBookmarkToFolder('b2', 'f1');
assert.equal(ctx.state.bookmarks.find(b => b.id === 'b2').folderId, 'f1');
assert.equal(ctx.state.bookmarkFolders.find(f => f.id === 'f1').collapsed, false);

ctx.activeBookmarkFolder = 'f1';
ctx.deleteBookmarkFolder('f1');
assert.equal(ctx.state.bookmarkFolders.length, 1);
assert.equal(ctx.activeBookmarkFolder, 'all');
assert.deepEqual(ctx.state.bookmarks.map(b => b.folderId), ['', '', 'f2']);
assert.equal(ctx.saves, 2);
assert.equal(ctx.renders, 2);

const importKeys = [
  'folders', 'cssMacroFolders', 'characterFolders', 'scenarios', 'records', 'catalog',
  'cssMacros', 'cssPopupDictionary', 'bookmarks', 'bookmarkFolders', 'musicFolders',
  'musicTracks', 'rulebooks', 'dataSheets', 'characters',
];
const emptyCollections = () => Object.fromEntries(importKeys.map(key => [key, []]));
const mergeCtx = {
  state: emptyCollections(),
  mkId: () => 'imported-folder',
  getSharedMemos: () => [],
};
mergeCtx.state.bookmarkFolders.push({ id: 'f1' });
const payload = {
  ...emptyCollections(),
  bookmarkFolders: [{ id: 'f1' }, { id: 'f2' }],
  bookmarks: [{ id: 'b1', folderId: 'f1' }, { id: 'b2', folderId: 'f2' }, { id: 'b3', folderId: '' }],
  sharedMemoOwner: { memos: [] },
};
vm.createContext(mergeCtx);
vm.runInContext(html.slice(html.indexOf('function reserveImportId('), html.indexOf('function replaceStateWithImportPayload(')), mergeCtx);
mergeCtx.reassignImportedIdsForMerge(payload);
assert.deepEqual(payload.bookmarkFolders.map(folder => folder.id), ['imported-folder', 'f2']);
assert.deepEqual(payload.bookmarks.map(bookmark => bookmark.folderId), ['imported-folder', 'f2', '']);

console.log('bookmark-folders checks: OK');
