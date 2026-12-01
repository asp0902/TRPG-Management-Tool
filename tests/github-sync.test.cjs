const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const index = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

assert.match(index, /location\.replace\('\.\/TRPG%20/, 'GitHub Pages 루트에서 앱 파일로 이동해야 합니다.');
assert.match(html, /id="github-sync-btn"[^>]*onclick="openGitHubSyncModal\(\)"/, 'GitHub 동기화 버튼이 필요합니다.');
assert.match(html, /GITHUB_SYNC_INTERVAL_MS = 5 \* 60 \* 1000/, '원격 업로드는 5분 제한을 사용해야 합니다.');
assert.match(html, /headers: \{ Accept: 'application\/vnd\.github\.raw\+json' \}/, '1MB가 넘는 최신본은 raw 응답으로 읽어야 합니다.');
assert.match(html, /if \(input\.remoteChanged && input\.localChanged\) return 'conflict'/, '양쪽 변경 시 자동 덮어쓰기를 막아야 합니다.');
assert.match(html, /bootMark\('first-render-done'\);[\s\S]*?startLeaderDuties\(\);/, 'GitHub 동기화는 첫 렌더 뒤 백그라운드로 시작해야 합니다(렌더를 막으면 안 됨).');
assert.match(html, /function startLeaderDuties\(\) \{[\s\S]*?initGitHubSync\(\)/, '주 창 업무(startLeaderDuties)에 GitHub 동기화 시작이 있어야 합니다(#279).');
assert.ok(!/await initGitHubSync\(\)/.test(html), '시작 동기화를 await 하면 첫 렌더가 지연됩니다.');
assert.match(html, /const localChangedNow = localChanged \|\| githubSyncDirty;/, '받는 동안의 편집은 pull 이 덮어쓰지 않도록 다시 확인해야 합니다.');

const decisionFunction = html.match(/function getGitHubSyncDecision\(input\) \{[\s\S]*?\n\}/)?.[0];
assert.ok(decisionFunction, '동기화 결정 함수를 찾을 수 없습니다.');
const context = {};
vm.runInNewContext(`${decisionFunction}; decide = getGitHubSyncDecision;`, context);

assert.equal(context.decide({ remoteExists: false, localHasData: true }), 'push');
assert.equal(context.decide({ remoteExists: true, paired: false, localHasData: false }), 'pull');
assert.equal(context.decide({ remoteExists: true, paired: true, remoteChanged: true, localChanged: false }), 'pull');
assert.equal(context.decide({ remoteExists: true, paired: true, remoteChanged: false, localChanged: true }), 'push');
assert.equal(context.decide({ remoteExists: true, paired: true, remoteChanged: true, localChanged: true }), 'conflict');

// #147: 메타데이터 JSON·빈 데이터·크기 불일치는 적용하지 않는다
assert.match(html, /cache: 'no-store',\s*\.\.\.options/, '모든 GitHub 요청은 HTTP 캐시를 쓰지 않아야 합니다.');
assert.match(html, /&raw=\$\{encodeURIComponent\(meta\.sha/, '원본 요청은 메타 요청과 다른 URL 이어야 합니다.');
const guard = ['GITHUB_SYNC_DATA_KEYS', 'validateGitHubSyncRemoteData', 'importPayloadHasData']
  .map(name => html.match(new RegExp(`(?:const ${name} = [^;]*;|function ${name}\\([^]*?\\n\\})`))[0]).join('\n');
const guardContext = {};
vm.runInNewContext(`${guard}; v = validateGitHubSyncRemoteData; has = importPayloadHasData;`, guardContext);
const metaJson = { name: 'x', sha: 'abc', size: 34279679, content: '', encoding: 'none' };
assert.throws(() => guardContext.v(metaJson, { size: 34279679 }, 200), /앱 데이터가 아닙니다/);
assert.throws(() => guardContext.v({}, { size: 10 }, 2), /앱 데이터가 아닙니다/);
assert.throws(() => guardContext.v({ scenarios: [] }, { size: 34279679 }, 41), /크기/);
assert.doesNotThrow(() => guardContext.v({ scenarios: [], records: [] }, { size: 100 }, 40));
assert.doesNotThrow(() => guardContext.v([], { size: 0 }, 2));
assert.equal(guardContext.has({ scenarios: [], records: [] }), false);
assert.equal(guardContext.has({ scenarios: [{}] }), true);
assert.match(html, /토큰이 저장소에 접근할 수 없습니다/);
assert.match(html, /if \(!importPayloadHasData\(payload\)\) \{[\s\S]*?throw new Error/, '빈 결과는 적용하지 않아야 합니다.');
assert.match(html, /if \(!hasGitHubSyncData\(\) && meta\.exists && meta\.size > 0\)/, '빈 로컬이 크기가 작은 조각 목록도 덮어쓰면 안 됩니다.');

const diffCode = html.slice(html.indexOf('const GITHUB_SYNC_LOSS_LABELS'), html.indexOf('function githubSyncPullRisk'));
const diffContext = {};
vm.runInNewContext(`${diffCode}; diff = githubSyncDiffSummary;`, diffContext);
const summary = diffContext.diff({
  scenarios: [{ id: 'only-local' }, { id: 'both', title: '전' }, { id: 'same', data: { a: 1, b: 2 } }],
  records: [{ id: 0 }],
  catalog: [{ id: 'missing-key' }],
  bookmarks: [{ id: 'non-array' }],
}, {
  scenarios: [{ id: 'same', data: { b: 2, a: 1 } }, { id: 'both', title: '후' }, { id: 'only-remote' }],
  records: [],
  bookmarks: null,
});
assert.equal(summary.text, '시나리오: 이 기기에만 1 · GitHub에만 1 · 내용 다름 1\n기록: 이 기기에만 1');
assert.equal(summary.hasLoss, true);
const addition = diffContext.diff({ scenarios: [{ id: 'same' }] }, [{ id: 'same' }, { id: 'new' }]);
assert.equal(addition.text, '시나리오: GitHub에만 1');
assert.equal(addition.hasLoss, false);
assert.equal(diffContext.diff({ scenarios: [] }, {}).text, '');
const undefinedKeys = { scenarios: [{ id: 'same', extra: undefined, data: { extra: undefined, kept: 1 } }] };
const omittedKeys = { scenarios: [{ id: 'same', data: { kept: 1 } }] };
assert.equal(diffContext.diff(undefinedKeys, omittedKeys).text, '');
assert.equal(diffContext.diff(omittedKeys, undefinedKeys).text, '');

const warningCode = ['GITHUB_SYNC_FAIL_WARN_MS', 'githubSyncWarnLongFailure']
  .map(name => html.match(new RegExp(`(?:const ${name} = [^;]*;|function ${name}\\([^]*?\\n\\})`))[0]).join('\n');
const notices = [];
const warningStorage = new Map();
const failedAt = '2026-11-28T00:00:00.000Z';
const day = 24 * 60 * 60 * 1000;
let now = Date.parse(failedAt) + day - 1;
const warningContext = {
  Date: class extends Date {
    constructor() { super(now); }
    static now() { return now; }
  },
  localStorage: { getItem: key => warningStorage.get(key), setItem: (key, value) => warningStorage.set(key, value) },
  showToast: message => notices.push(message),
};
vm.runInNewContext(warningCode, warningContext);
const failure = { firstAt: failedAt, message: '테스트 오류' };
warningContext.githubSyncWarnLongFailure(failure);
assert.equal(notices.length, 0);
now++;
warningContext.githubSyncWarnLongFailure(failure);
warningContext.githubSyncWarnLongFailure(failure);
assert.deepEqual(notices, ['동기화(GitHub)가 1일째 실패 중입니다: 테스트 오류']);
assert.match(html, /setGitHubSyncStatus\(githubSyncFailureText\(fail\), 'error'\)/, '실패 상태에 같은 오류를 중복 표시하지 않아야 합니다.');

console.log('github sync checks: OK');
