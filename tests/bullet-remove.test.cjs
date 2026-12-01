const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');

// 글머리 해제(#178): 메뉴 맨 위 항목, CE 해제, textarea 접두어 제거, 같은 프리셋 재클릭 토글
assert.match(html, /<button type="button" class="tb-bullet-clear">[^']*글머리 해제<\/span><\/button><div class="tb-bullet-presets">/);
assert.match(html, /clearBtn\.disabled = !tbCanRemoveBullet\(\)/);
assert.match(html, /function tbRemoveCEBullet\(root, sourceRange\)/);
assert.match(html, /function tbUnwrapCEListItem\(li, root\)/);
assert.match(html, /tbCEListSymbolMatches\(currentList, symbol\)\) return tbRemoveCEBullet/, '같은 기호를 다시 누르면 해제');

// textarea와 편집 칸이 공유하는 접두어 제거 규칙
const start = html.indexOf('function tbBulletPrefixes()');
const end = html.indexOf('function tbCEBulletPrefixTargets(', start);
assert.ok(start > 0 && end > start);
const ctx = { TB_DEFAULT_BULLET: '•', TB_SMALL_BULLET: '∙', tbGetCustomBulletSymbols: () => ['★', '→→'] };
vm.runInNewContext(`${html.slice(start, end)}\nthis.strip = tbStripBulletPrefix;`, ctx);
for (const [input, expected] of [['• 하나', '하나'], ['- 둘', '둘'], ['⛤ 셋', '셋'], ['● 넷', '넷'], ['∙ 작은', '작은'], ['★ 다섯', '다섯'], ['→→ 여섯', '여섯'], ['그냥', '그냥'], ['-없음', '-없음'], ['•붙음', '•붙음']]) {
  assert.equal(ctx.strip(input), expected, input);
}
assert.equal(ctx.strip('•\u00a0붙여넣기'), '붙여넣기');
assert.equal(ctx.strip('→→\u00a0 남겨 둔 공백'), ' 남겨 둔 공백');
assert.equal(ctx.strip('•\t탭'), '•\t탭');
assert.match(html, /line\.source\?\.matches\?\.\(TB_BULLET_KEEP_SELECTOR\)/, '글머리 적용 때 제목 태그 유지(#435)');
console.log('bullet remove checks: OK');
