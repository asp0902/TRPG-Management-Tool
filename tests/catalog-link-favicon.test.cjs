const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').split('\r\n').join('\n');
// 라벨 없는 링크 = 그 사이트 /favicon.ico 로고, 그림 실패 시 글자 라벨로 되돌림
const fn = name => { const a = html.indexOf(`function ${name}(`); return html.slice(a, html.indexOf('\n}', a) + 2); };
const ctx = { URL };
vm.runInNewContext(fn('normalizeLinkUrl') + fn('catalogLinkFaviconUrl') + ';this.f=catalogLinkFaviconUrl;', ctx);
assert.equal(ctx.f('https://github.com/a/b'), 'https://github.com/favicon.ico');
assert.equal(ctx.f('example.com/x'), 'https://example.com/favicon.ico');
assert.equal(ctx.f(''), '');
assert.equal(ctx.f('javascript:alert(1)'), '');
assert.ok(html.includes("const image = selected.image || (value ? '' : catalogLinkFaviconUrl(lk.url));"));
assert.ok(html.includes(`onerror="this.nextElementSibling.hidden=false;this.remove()"`));
// 링크 관리 제목 = 첨부 파일 제목 11px
assert.ok(html.includes('.catalog-links-popover > .clp-head { font-size: 11px;'));
assert.ok(/\.clp-attach-head \{[^}]*font-size: 11px/.test(html));
console.log('catalog link favicon checks: OK');
