// 선택한 블록이 목차 어디쯤인지 표시(#481): 위치 앞의 마지막 목차 항목 하나에 .toc-here
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.match(html, /\.toc-here \{/);
assert.match(html, /data-toc-block="\$\{b\.id\}"/);
assert.match(html, /data-toc-heading="\$\{index\}"/);
assert.match(html, /data-rb-heading="' \+ index \+ '"/);
assert.match(cut('function selectBlock(id)', '\n}\n'), /queueTocHere\(\)/);
assert.match(html, /listEl\.innerHTML = renderChapterBranch\('', 0, new Set\(\), 0\);\n  queueTocHere\(\);/);
// 문서 순서: 숫자 위치. el 이 point 를 품으면 contains
const FOLLOWING = 4;
const mk = (pos, end = pos) => ({ pos, end, contains: p => p.pos > pos && p.pos <= end, compareDocumentPosition: p => (p.pos > pos ? FOLLOWING : 2) });
const H1 = mk(41), H2 = mk(43), BOX = mk(40, 45);
const ctx = { Node: { DOCUMENT_POSITION_FOLLOWING: FOLLOWING } };
vm.createContext(ctx);
vm.runInContext(cut('function tocPickHere', 'function markTocHere'), ctx);
const A = mk(1, 5), B = mk(10), C = mk(20);
const entries = [{ btn: 'a', el: A }, { btn: 'b', el: B }, { btn: 'x', el: null }, { btn: 'c', el: C }];
assert.equal(ctx.tocPickHere(entries, mk(3)), 'a', '항목 블록 안');
assert.equal(ctx.tocPickHere(entries, B), 'b', '항목 블록 자체');
assert.equal(ctx.tocPickHere(entries, mk(15)), 'b', '두 항목 사이 → 앞 항목');
assert.equal(ctx.tocPickHere(entries, mk(30)), 'c', '마지막 뒤');
assert.equal(ctx.tocPickHere(entries, mk(0)), null, '첫 항목 앞');
assert.equal(ctx.tocPickHere(entries, null), null);
assert.equal(ctx.tocPickHere([{ btn: 'c', el: C }, { btn: 'h1', el: H1 }, { btn: 'h2', el: H2 }], BOX), 'h1', '고른 블록 안 첫 제목');
assert.equal(ctx.tocPickHere([{ btn: 'h1', el: H1 }, { btn: 'h2', el: H2 }], mk(44)), 'h2', '글자 위치 앞 제목');
console.log('toc here: ok');
