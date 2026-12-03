// 탭별 스크롤 위치 기억(#498)
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.match(cut('function switchPage(page) {', '\n}\n'), /restoreTabScroll\(page\);/, 'switchPage 끝에서 되돌림');
const ctx = { CSS: { escape: s => s } }; vm.createContext(ctx);
vm.runInContext(cut('function tabScrollElKey', "document.addEventListener('scroll'"), ctx);
assert.equal(ctx.tabScrollElKey({ id: 'panel-body' }), '#panel-body');
const host = { id: 'page-rulebook' };
assert.equal(ctx.tabScrollElKey({ id: '', className: 'rb-chapter-list foo', parentElement: { closest: () => host } }), '#page-rulebook .rb-chapter-list');
assert.equal(ctx.tabScrollElKey({ id: '', className: '', parentElement: { closest: () => host } }), '', '이름 못 붙이면 저장 안 함');
console.log('tab scroll memory: ok');
