const assert = require('node:assert/strict');
const { createHash, webcrypto } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
const cut = (start, end) => html.slice(html.indexOf(start), html.indexOf(end));
const syncCode = (cut('const GITHUB_SYNC_LAST_CONTENT_KEY', 'const GITHUB_SYNC_LAST_AT_KEY')
  + cut('function getGitHubSyncDecision', 'function setGitHubSyncStatus')
  + cut('const GITHUB_SYNC_TIMEOUT_MS', '// 자동 동기화 중 입력 칸')
  + cut('function disconnectGitHubSync', 'async function initGitHubSync'))
  .replace('16 * 1024 * 1024', '1024').replace('40 * 1024 * 1024', '1536').replace('32 * 1024', '32');
const latest = 'trpg-tool.latest.json';
const server = 'https://api.github.com/contents/';
const savedAt = '2026-11-28T10:20:00.000Z';
const later = '2026-11-28T10:25:00.000Z';
const contentKey = 'trpg-github-sync-last-content';
const pendingKey = 'trpg-github-sync-pending';
const buffer = data => Buffer.from(JSON.stringify(data));
const gitSha = data => createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');

function fixture() {
  const files = new Map();
  const puts = [];
  const putBodies = [];
  const gets = [];
  const imported = [];
  const storage = new Map();
  const api = { files, puts, putBodies, gets, imported, storage, rawGets: [], confirmations: [], snapshots: [],
    scheduled: 0, activePuts: 0, maxPuts: 0, nextSavedAt: savedAt };
  const context = vm.createContext({
    Blob, atob, crypto: webcrypto, AbortController, setTimeout: (callback, delay) => setTimeout(callback, delay > 1000 ? delay : 0), clearTimeout,
    GITHUB_SYNC_BRANCH: 'sync', GITHUB_SYNC_LAST_SHA_KEY: 'sha', GITHUB_SYNC_LAST_AT_KEY: 'at',
    GITHUB_SYNC_REPO: 'test/repo', GITHUB_SYNC_TOKEN_KEY: 'token', GITHUB_SYNC_ENABLED_KEY: 'enabled',
    githubSyncTrace: null, githubSyncRevision: 0, githubSyncDirty: false, githubSyncDirtySince: 0,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    getGitHubSyncToken: () => 'test', getGitHubSyncApiUrl: () => `${server}${latest}`,
    githubSyncMark: () => {}, githubContentsUrl: name => `${server}${name}`,
    scheduleGitHubSync: () => { api.scheduled += 1; },
    appStateBlocked: false, currentPage: '', state: { scenarios: [], records: [], cssMacros: [] }, lastLocalSavedAt: savedAt,
    isGitHubSyncEnabled: () => true, setGitHubSyncStatus: () => {}, getSharedMemos: () => [],
    flushPersist: async () => {}, waitForTypingIdle: async () => {}, bootMark: () => {},
    makeImportPayload: data => { imported.push(data); return Array.isArray(data) ? { scenarios: data } : data; },
    makeStatePayload: () => ({ ...context.state, savedAt: api.nextSavedAt }),
    persistNow: async () => { context.lastLocalSavedAt = api.nextSavedAt; return context.makeStatePayload(); },
    makeImportSnapshot: () => context.state, restoreImportSnapshot: snapshot => { context.state = snapshot; },
    replaceStateWithImportPayload: data => { context.state = { ...context.state, ...data }; },
    normalizeSidebarState: () => {}, refreshAfterImport: () => {},
    confirm: message => { api.confirmations.push(message); return api.confirmAnswer ?? true; },
    saveProtectionSnapshot: async data => { api.snapshots.push(plain(data)); return api.snapshotResult ?? true; },
    stopGitHubSyncTimers: () => {}, updateGitHubSyncButton: () => {}, closeGitHubSyncModal: () => {}, showToast: () => {},
    blobToBase64: async blob => Buffer.from(await blob.arrayBuffer()).toString('base64'),
    fetch: async (url, options) => {
      if (url === 'https://api.github.com/repos/test/repo') return Response.json({});
      assert.ok(url.startsWith(server), `예상하지 못한 픽스처 URL: ${url}`);
      const target = new URL(url);
      const name = target.pathname.replace('/contents/', '');
      if (options.method !== 'PUT') {
        gets.push(name);
        if (name === 'sync-blobs') {
          assert.equal(target.searchParams.get('ref'), 'sync');
          assert.equal(options.headers.Accept, 'application/vnd.github+json');
          const entries = Array.from(files).filter(([name]) => name.startsWith('sync-blobs/'))
            .map(([name, data]) => ({ name: name.split('/')[1], sha: gitSha(data), size: data.length }));
          const listing = api.blobListing ? api.blobListing(entries) : entries.length ? entries : null;
          return listing === null ? Response.json({}, { status: 404 }) : Response.json(listing);
        }
        const data = files.get(name);
        if (!data) return Response.json({}, { status: 404 });
        if (options.headers.Accept === 'application/vnd.github.raw+json') {
          api.rawGets.push(name);
          return new Response(api.beforeRawGet?.(name, data) ?? data);
        }
        return Response.json({ sha: gitSha(data), size: data.length });
      }
      const { branch, content, sha } = JSON.parse(options.body);
      assert.equal(branch, 'sync');
      const data = Buffer.from(content, 'base64');
      assert.ok(data.length <= 1024);
      puts.push(name);
      putBodies.push(options.body);
      api.activePuts += 1;
      api.maxPuts = Math.max(api.maxPuts, api.activePuts);
      try {
        const failure = await api.beforePut?.(name, data);
        if (failure) return typeof failure === 'number' ? Response.json({}, { status: failure }) : failure;
        const previous = files.get(name);
        if (previous && gitSha(previous) !== sha) return Response.json({ message: 'file SHA is stale' }, { status: 409 });
        files.set(name, data);
        return Response.json({ content: { sha: gitSha(data), size: data.length } }, { status: 201 });
      } finally {
        api.activePuts -= 1;
      }
    },
  });
  vm.runInContext(syncCode + 'const ATTACH_SPLIT_BYTES = GITHUB_SYNC_API_FILE_BYTES;'
    + cut('async function githubFileExists', 'function blobToBase64')
    + cut('async function putGitHubFile', '// 이미지 전용 공개 저장소')
    + cut('async function fetchGitHubBlob', 'async function fetchAttachmentFromGitHub'), context);
  api.context = context;
  api.run = options => context.runGitHubSync(options);
  api.read = async () => (await context.getGitHubSyncRemote(await context.getGitHubSyncMeta())).data;
  api.write = (data, sha) => context.putGitHubSyncPayload(data, sha);
  return api;
}

function largeState() {
  const prefix = '{"version":3,"scenarios":[{"id":"s","title":"';
  const boundary = 'x'.repeat(1023 - Buffer.byteLength(prefix)) + '🚀';
  return {
    savedAt, version: 3, scenarios: [{ id: 's', title: boundary }],
    records: Array.from({ length: 14 }, (_, id) => ({ id, notes: `${id} ${'한글'.repeat((id + 1) * 14)}` })),
    cssMacros: [],
    bookmarks: [{ id: 'with-file', attachments: [{ sha256: '1'.repeat(64), size: 55 }] }],
    musicTracks: [{ id: 'music', attached: true, sha256: '2'.repeat(64) }],
    futureField: { other: '그대로' },
  };
}

const plain = value => JSON.parse(JSON.stringify(value));

test('작은 백업은 기존 형식, 기존 단일 JSON과 배열 백업도 원격에서 읽는다', async () => {
  const api = fixture();
  const small = { savedAt, scenarios: [{ id: 's', title: '한글' }] };
  assert.equal((await api.write(small)).sha, gitSha(api.files.get(latest)));
  assert.deepEqual(api.puts, [latest]);
  assert.deepEqual(plain(await api.read()), small);
  api.files.set(latest, buffer([{ id: 'old' }]));
  assert.deepEqual(plain(await api.read()), [{ id: 'old' }]);
});

test('UTF-8 문자가 경계에 걸려도 나눈 전체 상태와 파일 참조를 복원한다', async () => {
  const api = fixture();
  const data = largeState();
  await api.write(data);
  const manifest = JSON.parse(api.files.get(latest));
  assert.equal(manifest.trpgSyncFormat, 'trpg-tool-split-v1');
  assert.equal(manifest.partBytes, 1024);
  assert.ok(manifest.parts.length > 4);
  assert.equal(api.puts.at(-1), latest);
  const firstPart = api.files.get(`sync-state/${manifest.parts[0]}`);
  assert.equal(firstPart[1023], 0xf0, '4바이트 UTF-8 문자의 첫 바이트에서 조각이 잘린다');
  assert.deepEqual(plain(await api.read()), data);
});

test('조각 크기를 기록하기 전의 분할 목록도 읽는다', async () => {
  const api = fixture();
  const { savedAt, ...state } = largeState();
  const content = buffer(state);
  const parts = [];
  for (let offset = 0; offset < content.length; offset += 1536) {
    const part = content.subarray(offset, offset + 1536);
    const sha = gitSha(part);
    api.files.set(`sync-state/${sha}`, part);
    parts.push(sha);
  }
  api.files.set(latest, buffer({ trpgSyncFormat: 'trpg-tool-split-v1', savedAt, size: content.length, parts }));
  assert.deepEqual(plain(await api.read()), { savedAt, ...state });
});

test('첨부를 작은 조각으로 올리고 이전 미완료 조각과 완성본을 구분한다', async () => {
  const api = fixture();
  const attachment = Buffer.alloc(2500, 7);
  const sha = createHash('sha256').update(attachment).digest('hex');
  const base = `attachments/${sha}`;
  api.files.set(`${base}.part0`, Buffer.alloc(1536, 7));
  await api.context.uploadAttachmentToGitHub(sha, new Blob([attachment]));
  const manifest = JSON.parse(api.files.get(`${base}.json`));
  assert.deepEqual(manifest.parts.map(part => part.size), [1024, 1024, 452]);
  assert.ok(manifest.parts.every(part => part.name.startsWith(`${sha}.1024.part`)));
  assert.deepEqual(Buffer.concat(manifest.parts.map(part => api.files.get(`attachments/${part.name}`))), attachment);
  assert.equal(api.puts.at(-1), `${base}.json`);
  api.puts.length = 0;
  await api.context.uploadAttachmentToGitHub(sha, new Blob([attachment]));
  assert.deepEqual(api.puts, []);
  api.files.delete(`${base}.json`);
  api.files.set(base, attachment);
  await api.context.uploadAttachmentToGitHub(sha, new Blob([attachment]));
  assert.deepEqual(api.puts, []);
});

test('중단 후에도 이전 최신본을 유지하고 재시도는 완료된 조각을 재사용한다', async () => {
  const api = fixture();
  const old = buffer({ savedAt, records: [{ id: 'old' }] });
  api.files.set(latest, old);
  const data = largeState();
  api.beforePut = name => api.puts.length === 3 && name !== latest ? 503 : undefined;
  await assert.rejects(api.write(data, gitSha(old)), /503/);
  assert.deepEqual(api.files.get(latest), old);
  const complete = new Set(api.puts.slice(0, 2));
  assert.equal(complete.size, 2);
  api.puts.length = 0;
  api.beforePut = null;
  data.savedAt = '2026-11-28T10:25:00.000Z';
  await api.write(data, gitSha(old));
  assert.ok(api.puts.every(name => !complete.has(name)));
  assert.deepEqual(plain(await api.read()), data);
});

test('동일 조각 경쟁은 재확인하고 다른 기기가 갱신한 최신본을 덮어쓰지 않는다', async () => {
  const api = fixture();
  const old = buffer({ savedAt, records: [{ id: 'old' }] });
  const concurrent = buffer({ savedAt, records: [{ id: 'concurrent' }] });
  api.files.set(latest, old);
  api.beforePut = (name, data) => {
    if (name === api.puts[0]) { api.files.set(name, data); return 422; }
    if (name === latest) api.files.set(latest, concurrent);
  };
  await assert.rejects(api.write(largeState(), gitSha(old)), /409/);
  assert.deepEqual(api.files.get(latest), concurrent);
  assert.ok(api.gets.filter(name => name === api.puts[0]).length >= 2);
  await assert.rejects(api.context.getGitHubSyncRemote({ sha: gitSha(old), size: old.length }), /읽는 동안 변경/);
});

test('손상되거나 빠진 조각과 잘못된 목록은 가져오기 전에 거부한다', async () => {
  const api = fixture();
  await api.write(largeState());
  const manifest = JSON.parse(api.files.get(latest));
  const name = `sync-state/${manifest.parts[0]}`;
  api.files.set(name, Buffer.alloc(1024, 7));
  await assert.rejects(api.read(), /해시가 맞지 않습니다/);
  api.files.delete(name);
  await assert.rejects(api.read(), /404/);
  api.files.set(latest, buffer({ ...manifest, parts: ['../attachments/test'] }));
  await assert.rejects(api.read(), /조각 목록 형식/);
  assert.equal(api.imported.length, 0);
});

test('업로드 도중 생긴 편집은 다음 자동 동기화 대상으로 남긴다', () => {
  const api = fixture();
  api.context.githubSyncDirty = true;
  api.context.githubSyncRevision = 2;
  api.context.rememberGitHubSync('first', savedAt, 1);
  assert.equal(api.storage.get('sha'), 'first');
  assert.equal(api.context.githubSyncDirty, true);
  assert.equal(api.scheduled, 1);
  api.context.rememberGitHubSync('second', savedAt, 2);
  assert.equal(api.context.githubSyncDirty, false);
});

test('최신본 저장 후 응답을 잃으면 원격 SHA로 완료를 확인하되 새 편집은 지우지 않는다', async () => {
  const api = fixture();
  const data = largeState();
  api.beforePut = (name, bytes) => {
    if (name !== latest) return;
    api.files.set(name, bytes);
    return 503;
  };
  await assert.rejects(api.write(data), /503/);
  const meta = await api.context.getGitHubSyncMeta();
  const pending = JSON.parse(api.storage.get(pendingKey));
  assert.equal(pending.contentKey, api.context.githubSyncContentKey(JSON.parse(api.files.get(latest))));
  assert.ok(pending.contentKey);
  api.context.recoverGitHubSyncPublication({ ...meta, sha: 'different' });
  assert.equal(api.storage.get('sha'), undefined);
  api.context.githubSyncDirty = true;
  api.context.recoverGitHubSyncPublication(meta);
  assert.equal(api.storage.get('sha'), meta.sha);
  assert.equal(api.storage.get('at'), data.savedAt);
  assert.equal(api.storage.get(contentKey), `${meta.sha}|${pending.contentKey}`);
  assert.equal(api.storage.has(pendingKey), false);
  assert.equal(api.context.githubSyncDirty, true);
  api.context.disconnectGitHubSync();
  assert.equal(api.storage.has(contentKey), false);
});

const branchMoved = () => Response.json({ message: `is at ${'a'.repeat(40)} but expected ${'b'.repeat(40)}` }, { status: 409 });

test('데이터와 첨부 쓰기를 직렬화하고 브랜치 409는 같은 SHA 조건으로 다시 보낸다', async () => {
  const api = fixture();
  const old = buffer({ savedAt, records: [{ id: 'old' }] });
  api.files.set(latest, old);
  let latestCalls = 0;
  api.beforePut = async name => {
    await new Promise(resolve => setTimeout(resolve, 5));
    if (name === latest && ++latestCalls === 1) return branchMoved();
  };
  const payload = { savedAt, records: [{ id: 'new' }] };
  const attachment = new Blob(['file contents']);
  await Promise.all([
    api.write(payload, gitSha(old)),
    api.context.uploadAttachmentToGitHub('1'.repeat(64), attachment),
  ]);
  assert.equal(api.maxPuts, 1);
  assert.equal(latestCalls, 2);
  const latestBodies = api.putBodies.filter((_, i) => api.puts[i] === latest);
  assert.equal(latestBodies[0], latestBodies[1]);
  assert.equal(JSON.parse(latestBodies[0]).sha, gitSha(old));
  assert.deepEqual(plain(await api.read()), payload);
});

test('재시도 중 다른 기기가 최신본 자체를 바꾸면 그 데이터를 보존한다', async () => {
  const api = fixture();
  const old = buffer({ savedAt, records: [{ id: 'old' }] });
  const concurrent = buffer({ savedAt, records: [{ id: 'other-device' }] });
  api.files.set(latest, old);
  api.beforePut = () => {
    if (api.puts.length !== 1) return;
    api.files.set(latest, concurrent);
    return branchMoved();
  };
  await assert.rejects(api.write({ savedAt, records: [{ id: 'mine' }] }, gitSha(old)), /file SHA is stale/);
  assert.equal(api.puts.length, 2);
  assert.deepEqual(api.files.get(latest), concurrent);
  api.beforePut = null;
  await api.context.putGitHubFile('attachments/after-conflict', new Blob(['next']), 'test');
  assert.equal(api.files.get('attachments/after-conflict').toString(), 'next');
});

async function pairSplit(api) {
  api.context.state = largeState();
  await api.run({ manual: true, forcePush: true });
  api.puts.length = 0;
  api.rawGets.length = 0;
  const manifest = JSON.parse(api.files.get(latest));
  assert.equal(api.storage.get('sha'), gitSha(api.files.get(latest)));
  assert.equal(api.storage.get(contentKey), `${api.storage.get('sha')}|${manifest.size}:${manifest.partBytes}:${manifest.parts.join('')}`);
  return manifest;
}

test('시각만 바뀐 원격은 SHA만 옮기고 로컬 편집은 조각 다운로드 없이 업로드한다', async () => {
  const api = fixture();
  const manifest = await pairSplit(api);
  const originalKey = api.context.getGitHubSyncLastContent();
  const changedTime = buffer({ ...manifest, savedAt: later });
  api.files.set(latest, changedTime);
  await api.run({ automatic: true });
  assert.deepEqual(api.rawGets, [latest]);
  assert.deepEqual(api.puts, []);
  assert.equal(api.storage.get('sha'), gitSha(changedTime));
  assert.equal(api.storage.get('at'), savedAt);
  assert.equal(api.storage.get(contentKey), `${gitSha(changedTime)}|${originalKey}`);

  api.files.set(latest, buffer({ ...manifest, savedAt }));
  api.rawGets.length = 0;
  api.context.state.scenarios[0].title += ' 로컬 편집';
  api.context.githubSyncDirty = true;
  api.nextSavedAt = later;
  await api.run({ automatic: true });
  assert.deepEqual(api.rawGets, [latest]);
  assert.equal(api.puts.at(-1), latest);
  assert.equal(api.storage.get('at'), later);
  assert.notEqual(api.context.getGitHubSyncLastContent(), originalKey);
  assert.deepEqual(plain(await api.read()), { ...api.context.state, savedAt: later });
});

test('조각 지문이 같아도 원격 목록의 크기, SHA, 형식이 맞아야 SHA를 옮긴다', async () => {
  const api = fixture();
  const manifest = await pairSplit(api);
  const oldSha = api.storage.get('sha');
  api.files.set(latest, buffer({ ...manifest, savedAt: later }));
  for (const savedAt of ['2026-11-28T10:26:00.000Z', '']) {
    api.beforeRawGet = () => buffer({ ...manifest, savedAt });
    await assert.rejects(api.run({ automatic: true }), /읽는 동안 변경/);
  }
  api.beforeRawGet = null;
  api.files.set(latest, buffer({ ...manifest, savedAt: 'invalid' }));
  await assert.rejects(api.run({ automatic: true }), /조각 목록 형식/);
  assert.equal(api.storage.get('sha'), oldSha);
  assert.deepEqual(api.puts, []);
  assert.ok(api.rawGets.every(name => name === latest));
});

test('같은 조각 내용은 자동·수동으로 업로드해도 PUT 없이 성공 처리한다', async () => {
  const api = fixture();
  await pairSplit(api);
  const sha = api.storage.get('sha');
  api.context.githubSyncDirty = true;
  api.nextSavedAt = later;
  await api.run({ automatic: true });
  assert.equal(api.context.githubSyncDirty, false);
  assert.equal(api.storage.get('at'), later);
  await api.run({ manual: true, forcePush: true });
  assert.deepEqual(api.puts, []);
  assert.equal(api.storage.get('sha'), sha);
  assert.equal(api.storage.has(pendingKey), false);

  api.files.set(latest, buffer({ ...JSON.parse(api.files.get(latest)), savedAt: later }));
  await api.run({ manual: true, forcePush: true });
  assert.deepEqual(api.puts, [latest], '원격 SHA가 기준 SHA와 다르면 PUT을 생략하지 않는다');
});

test('실제 원격 변경은 충돌하고 같은 SHA의 자동 재시도는 다운로드하지 않는다', async () => {
  const api = fixture();
  const manifest = await pairSplit(api);
  const oldSha = api.storage.get('sha');
  const other = fixture();
  const data = largeState();
  data.scenarios[0].title += ' GitHub 편집';
  await other.write(data);
  for (const [name, bytes] of other.files) api.files.set(name, bytes);

  api.beforeRawGet = () => {
    api.context.githubSyncDirty = true;
    api.context.state.records.push({ id: 'local-only' });
    api.beforeRawGet = null;
  };
  const conflict = /^동기화 충돌: 이 기기와 GitHub가 모두 변경되었습니다\. 최신본 불러오기 또는 현재 데이터 업로드를 선택하세요\.\n시나리오: 내용 다름 1\n기록: 이 기기에만 1$/;
  await assert.rejects(api.run({ automatic: true }), { message: conflict });
  assert.equal(api.rawGets.filter(name => name === latest).length, 1);
  assert.ok(api.rawGets.some(name => name.startsWith('sync-state/')));
  assert.equal(api.storage.get('sha'), oldSha);
  assert.deepEqual(api.puts, []);
  api.rawGets.length = 0;
  api.context.state.records.push({ id: 'local-only-2' });
  await assert.rejects(api.run({ automatic: true }), { message: conflict });
  assert.deepEqual(api.rawGets, []);
  await assert.rejects(api.run({ manual: true }), /기록: 이 기기에만 2/);
  assert.ok(api.rawGets.some(name => name.startsWith('sync-state/')));

  await api.run({ manual: true, forcePull: true });
  assert.equal(api.storage.get(contentKey), `${api.storage.get('sha')}|${api.context.githubSyncContentKey(JSON.parse(api.files.get(latest)))}`);
  api.files.set(latest, buffer(manifest));
  api.context.githubSyncDirty = true;
  await assert.rejects(api.run({ automatic: true }), /동기화 충돌/);
  api.files.set(latest, other.files.get(latest));
  await api.run({ manual: true, forcePush: true });
  api.rawGets.length = 0;
  api.files.set(latest, buffer(manifest));
  api.context.githubSyncDirty = true;
  await assert.rejects(api.run({ automatic: true }), /동기화 충돌/);
  assert.ok(api.rawGets.some(name => name.startsWith('sync-state/')), '업로드 성공 후 이전 충돌 문구를 재사용하지 않는다');
});

test('이전 버전 탭이 SHA만 바꾸면 기존 지문으로 충돌이나 PUT을 건너뛰지 않는다', async () => {
  const api = fixture();
  await pairSplit(api);
  const stored = api.storage.get(contentKey);
  const other = fixture();
  const data = largeState();
  data.scenarios[0].title += ' 이전 버전 탭 편집';
  const { sha } = await other.write(data);
  api.storage.set('sha', sha);
  api.context.githubSyncDirty = true;

  assert.equal(api.context.getGitHubSyncLastContent(), '');
  await assert.rejects(api.run({ automatic: true }), /동기화 충돌/);
  assert.equal(api.storage.get('sha'), sha);
  assert.equal(api.storage.get(contentKey), stored);
  assert.deepEqual(api.puts, []);

  for (const [name, bytes] of other.files) api.files.set(name, bytes);
  await api.run({ manual: true, forcePush: true });
  assert.deepEqual(api.puts, [latest]);
  assert.deepEqual(plain(await api.read()), { ...api.context.state, savedAt });
});

test('지문을 알 수 없는 성공, 이전 PENDING 복구는 기존 지문을 지운다', async () => {
  const api = fixture();
  await pairSplit(api);
  const small = buffer({ savedAt, scenarios: [{ id: 'small' }] });
  api.files.set(latest, small);
  await api.run({ manual: true, forcePull: true });
  assert.equal(api.storage.get('sha'), gitSha(small));
  assert.equal(api.storage.has(contentKey), false);

  api.storage.set(contentKey, 'old');
  api.storage.set(pendingKey, JSON.stringify({ sha: gitSha(small), savedAt }));
  api.context.recoverGitHubSyncPublication(await api.context.getGitHubSyncMeta());
  assert.equal(api.storage.has(contentKey), false);

  api.context.state = { scenarios: [{ id: 'small' }] };
  api.nextSavedAt = later;
  await api.run({ manual: true, forcePush: true });
  assert.deepEqual(api.puts, [latest], '작은 옛 형식은 같은 내용이어도 기존대로 올린다');
  assert.equal(api.storage.has(contentKey), false);
});

test('수동 불러오기는 부분 삭제·수정도 한 번 확인하고 보호 스냅샷 뒤 적용한다', async () => {
  const api = fixture();
  const local = [{ id: 'keep', title: 'local' }, { id: 'remove' }];
  const remote = [{ id: 'keep', title: 'remote' }, { id: 'add' }];
  api.context.state.scenarios = local;
  api.files.set(latest, buffer({ savedAt, scenarios: remote }));
  const pull = () => api.run({ manual: true, forcePull: true });
  api.confirmAnswer = false;
  await assert.rejects(pull(), /위험한 불러오기를 적용하지 않았습니다/);
  assert.deepEqual(api.snapshots, []);
  assert.equal(api.confirmations.length, 1);
  assert.match(api.confirmations[0], /시나리오: 이 기기에만 1 · GitHub에만 1 · 내용 다름 1/);

  api.confirmAnswer = true;
  api.snapshotResult = false;
  await assert.rejects(pull(), /보호 스냅샷을 만들지 못해/);
  assert.deepEqual(api.context.state.scenarios, local);
  assert.equal(api.storage.has('sha'), false);
  api.snapshotResult = true;
  const saveSnapshot = api.context.saveProtectionSnapshot;
  api.context.saveProtectionSnapshot = async data => {
    api.context.githubSyncRevision++;
    return saveSnapshot(data);
  };
  await assert.rejects(pull(), /스냅샷을 만드는 동안 이 기기의 데이터가 변경/);
  assert.deepEqual(api.context.state.scenarios, local);
  api.context.saveProtectionSnapshot = async data => {
    assert.deepEqual(api.context.state.scenarios, local);
    return saveSnapshot(data);
  };
  await pull();
  assert.deepEqual(api.snapshots.at(-1).scenarios, local);
  assert.deepEqual(plain(api.context.state.scenarios), remote);
});

test('부분 삭제는 자동 불러오기를 막지 않고 원격에만 추가된 항목은 수동 경고를 띄우지 않는다', async () => {
  const api = fixture();
  const local = [{ id: 'keep' }, { id: 'remove' }];
  api.context.state.scenarios = local;
  await api.run({ manual: true, forcePush: true });
  const reduced = [{ id: 'keep' }];
  api.files.set(latest, buffer({ savedAt, scenarios: reduced }));
  await api.run({ automatic: true });
  assert.deepEqual(plain(api.context.state.scenarios), reduced);
  api.files.set(latest, buffer({ savedAt, scenarios: local }));
  await api.run({ manual: true, forcePull: true });
  assert.deepEqual(plain(api.context.state.scenarios), local);
  assert.deepEqual(api.confirmations, []);
  assert.deepEqual(api.snapshots, []);
});

const imageBytes = length => Buffer.from(Array.from({ length }, (_, index) => (index * 53 + length) % 256));
const dataUrl = bytes => 'data:image/png;base64,' + bytes.toString('base64');
const blobPath = bytes => 'sync-blobs/' + gitSha(bytes);
const blobManifest = api => JSON.parse(api.files.get(latest));
const imageState = (...images) => ({
  savedAt, scenarios: [{ id: 'image', images: images.map(dataUrl) }], records: [], cssMacros: [],
});

test('v2는 임의 바이트와 패딩 0·1·2개, 한글·이모지 경계, CSS URL을 왕복하고 중복 blob을 한 번만 처리한다', async () => {
  const api = fixture();
  const images = [36, 38, 37].map(imageBytes);
  const prefix = '{"scenarios":[{"id":"image","title":"';
  const title = 'x'.repeat(1023 - Buffer.byteLength(prefix)) + '😀한글';
  const data = {
    savedAt, scenarios: [{ id: 'image', title, image: dataUrl(images[0]) }],
    cssMacros: [{ id: 'css', code: 'url(' + dataUrl(images[1]) + ') /* 한글 $&😀 */' }],
    records: [{ id: 'record', notes: '한글 ' + dataUrl(images[2]) + ' 😀', copy: dataUrl(images[0]) }],
  };
  let decodes = 0;
  api.context.atob = run => { decodes++; return atob(run); };
  const { contentKey } = await api.write(data);
  const manifest = blobManifest(api);
  assert.equal(manifest.trpgSyncFormat, 'trpg-tool-split-v2');
  assert.equal(contentKey, 'v2:' + manifest.size + ':1024:' + manifest.parts.join(''));
  assert.deepEqual(manifest.blobs, images.map(bytes => ({ sha: gitSha(bytes), size: bytes.length })));
  assert.equal(decodes, images.length);
  assert.equal(api.files.get('sync-state/' + manifest.parts[0])[1023], 0xf0);
  assert.deepEqual(api.puts, [...images.map(blobPath), ...manifest.parts.map(sha => 'sync-state/' + sha), latest]);
  for (const bytes of images) assert.deepEqual(api.files.get(blobPath(bytes)), bytes);
  assert.deepEqual(plain(await api.read()), data);
  assert.deepEqual(api.rawGets.filter(name => name.startsWith('sync-blobs/')), images.map(blobPath));
});

test('작은 데이터도 v2로 올리고 두 번째 동기화는 새 blob과 본문, 최신 목록만 PUT한다', async () => {
  const api = fixture();
  const first = imageBytes(36);
  const added = imageBytes(37);
  const replaceState = (...images) => {
    const { savedAt, ...state } = imageState(...images);
    api.context.state = state;
  };
  replaceState(first);
  await api.run({ manual: true, forcePush: true });
  assert.equal(blobManifest(api).trpgSyncFormat, 'trpg-tool-split-v2');
  assert.ok(buffer(imageState(first)).length < 1024);
  api.puts.length = 0;
  api.gets.length = 0;
  replaceState(first, added);
  api.context.githubSyncDirty = true;
  api.nextSavedAt = later;
  await api.run({ automatic: true });
  assert.deepEqual(api.puts, [blobPath(added), 'sync-state/' + blobManifest(api).parts[0], latest]);
  assert.equal(api.gets.filter(name => name === 'sync-blobs').length, 1);
  assert.ok(!api.gets.includes(blobPath(first)), '목록에서 확인한 blob은 개별 조회 없이 재사용한다');
  assert.deepEqual(plain(await api.read()), { ...imageState(first, added), savedAt: later });
});

test('자리표시 충돌은 기존 legacy·v1 바이트를 유지한다', async () => {
  const api = fixture();
  const small = imageState(imageBytes(36));
  small.records.push({ id: 'literal', notes: 'trpg-blob:' + 'a'.repeat(40) });
  const { sha } = await api.write(small);
  assert.deepEqual(api.puts, [latest]);
  assert.deepEqual(api.files.get(latest), buffer(small));
  assert.deepEqual(plain(await api.read()), small);

  const large = { ...small, futureField: '한글😀'.repeat(300) };
  api.puts.length = 0;
  await api.write(large, sha);
  const { savedAt, ...state } = large;
  const body = buffer(state);
  const parts = [];
  for (let offset = 0; offset < body.length; offset += 1024) {
    const part = body.subarray(offset, offset + 1024);
    parts.push(gitSha(part));
    assert.deepEqual(api.files.get('sync-state/' + parts.at(-1)), part);
  }
  assert.deepEqual(api.files.get(latest), buffer({ trpgSyncFormat: 'trpg-tool-split-v1', savedAt, size: body.length, partBytes: 1024, parts }));
  assert.deepEqual(api.puts, [...parts.map(sha => 'sync-state/' + sha), latest]);
  assert.deepEqual(plain(await api.read()), large);
  assert.ok(!api.gets.includes('sync-blobs'));
});

test('짧거나 비정규인 base64와 크기 한도 초과 run은 유지하고 한도 이하는 분리한다', async () => {
  const api = fixture();
  const prefix = 'data:image/png;base64,';
  const limit = imageBytes(1024);
  const runs = [
    'A'.repeat(28), 'A'.repeat(33), 'A'.repeat(36) + 'AB==',
    'A'.repeat(38) + '===', 'A'.repeat(39) + '=AAAA', imageBytes(1025).toString('base64'),
  ];
  const data = imageState(limit);
  data.scenarios[0].images.unshift(...runs.map(run => prefix + run));
  await api.write(data);
  const manifest = blobManifest(api);
  assert.deepEqual(manifest.blobs, [{ sha: gitSha(limit), size: limit.length }]);
  const body = Buffer.concat(manifest.parts.map(sha => api.files.get('sync-state/' + sha))).toString();
  for (const run of runs) assert.ok(body.includes(prefix + run));
  assert.deepEqual(plain(await api.read()), data);
});

test('blob 왕복 검증에 실패하면 업로드를 시작하지 않는다', async () => {
  const api = fixture();
  api.context.crypto = { subtle: { digest: async () => new Uint8Array(20) } };
  await assert.rejects(api.write(imageState(imageBytes(36), imageBytes(37))), /왕복 검증/);
  assert.deepEqual(api.puts, []);
  assert.equal(api.storage.has(pendingKey), false);
});

test('잘못된 v2 blob과 자리표시는 앱 상태와 기준 SHA를 바꾸기 전에 거부한다', async t => {
  const bytes = imageBytes(36);
  const name = blobPath(bytes);
  const otherSha = '0'.repeat(40);
  const editBody = (api, manifest, edit) => {
    const body = Buffer.from(edit(api.files.get('sync-state/' + manifest.parts[0]).toString()));
    const sha = gitSha(body);
    api.files.set('sync-state/' + sha, body);
    return { ...manifest, size: body.length, parts: [sha] };
  };
  const cases = [
    ['누락 blob', api => api.files.delete(name), /404/, true],
    ['손상 blob', api => api.files.set(name, Buffer.alloc(bytes.length)), /해시가 맞지/, true],
    ['크기가 다른 blob', api => api.files.set(name, Buffer.alloc(bytes.length - 1)), /크기 또는 해시/, true],
    ['빈 목록', (_, m) => { m.blobs = []; }, /blob 목록 형식/, false],
    ['중복 SHA', (_, m) => { m.blobs.push(m.blobs[0]); }, /blob 목록 형식/, false],
    ['잘못된 SHA', (_, m) => { m.blobs[0].sha = '../image'; }, /blob 목록 형식/, false],
    ['크기 0', (_, m) => { m.blobs[0].size = 0; }, /blob 목록 형식/, false],
    ['소수 크기', (_, m) => { m.blobs[0].size = 1.5; }, /blob 목록 형식/, false],
    ['크기 한도 초과', (_, m) => { m.blobs[0].size = 1025; }, /blob 목록 형식/, false],
    ['목록에만 있는 SHA', (_, m) => { m.blobs.push({ sha: otherSha, size: bytes.length }); }, /자리표시와 목록/, false],
    ['몸체에만 있는 SHA', (api, m) => Object.assign(m, editBody(api, m, body => body.replace(gitSha(bytes), otherSha))), /자리표시와 목록/, false],
    ['남은 잘못된 자리표시', (api, m) => Object.assign(m, editBody(api, m, body => body.slice(0, -1) + ',"note":"trpg-blob:bad"}')), /풀리지 않은 blob/, true],
  ];
  for (const [label, damage, error, readsBlob] of cases) {
    await t.test(label, async () => {
      const api = fixture();
      await api.write(imageState(bytes));
      api.storage.delete(pendingKey);
      api.storage.set('sha', otherSha);
      api.storage.set('at', savedAt);
      const manifest = blobManifest(api);
      api.gets.length = 0;
      damage(api, manifest);
      api.files.set(latest, buffer(manifest));
      const state = api.context.state;
      const before = plain(state);
      await assert.rejects(api.run({ automatic: true }), error);
      assert.equal(api.context.state, state);
      assert.deepEqual(plain(state), before);
      assert.equal(api.storage.get('sha'), otherSha);
      assert.deepEqual(api.imported, []);
      assert.deepEqual(api.gets.filter(path => path.startsWith('sync-blobs/')), readsBlob ? [name] : []);
    });
  }
});

test('두 번째 blob 업로드 실패 시 최신본을 보존하고 재시도에서 첫 blob을 재사용한다', async () => {
  const api = fixture();
  const images = [imageBytes(36), imageBytes(37)];
  const [first, second] = images.map(blobPath);
  const old = buffer({ savedAt, scenarios: [{ id: 'old' }] });
  api.files.set(latest, old);
  api.beforePut = name => name === second ? 503 : undefined;
  await assert.rejects(api.write(imageState(...images), gitSha(old)), /503/);
  assert.deepEqual(api.puts, [first, second]);
  assert.deepEqual(api.files.get(latest), old);
  assert.equal(api.storage.has(pendingKey), false);
  api.beforePut = null;
  api.puts.length = 0;
  await api.write(imageState(...images), gitSha(old));
  assert.deepEqual(api.puts, [second, 'sync-state/' + blobManifest(api).parts[0], latest]);
});

test('blob 폴더 응답이 잘리거나 404·객체여도 개별 메타데이터를 확인한다', async t => {
  for (const [label, listing] of [['잘림', []], ['404', null], ['객체', {}], ['잘못된 엔트리', 'wrong-size']]) {
    await t.test(label, async () => {
      const api = fixture();
      const bytes = imageBytes(36);
      const name = blobPath(bytes);
      api.files.set(name, bytes);
      api.blobListing = entries => listing === 'wrong-size' ? [{ ...entries[0], size: 1 }] : listing;
      await api.write(imageState(bytes));
      assert.deepEqual(api.gets.slice(0, 2), ['sync-blobs', name]);
      assert.equal(api.gets.filter(name => name === 'sync-blobs').length, 1);
      assert.deepEqual(api.puts, ['sync-state/' + blobManifest(api).parts[0], latest]);
    });
  }
});

test('blob 업로드 응답의 SHA 또는 크기가 다르면 최신본을 게시하지 않는다', async () => {
  const bytes = imageBytes(36);
  for (const content of [{ sha: '0'.repeat(40), size: bytes.length }, { sha: gitSha(bytes), size: 1 }]) {
    const api = fixture();
    api.beforePut = () => Response.json({ content });
    await assert.rejects(api.write(imageState(bytes)), /blob.*확인하지 못했습니다/);
    assert.deepEqual(api.puts, [blobPath(bytes)]);
    assert.ok(!api.files.has(latest));
  }
});

async function pairV2(api) {
  const { savedAt, ...state } = imageState(imageBytes(36));
  api.context.state = state;
  await api.run({ manual: true, forcePush: true });
  api.puts.length = 0;
  api.rawGets.length = 0;
  assert.match(api.context.getGitHubSyncLastContent(), /^v2:/);
  return blobManifest(api);
}

test('v2 지문이 같으면 시각 변경에 조각·blob을 받지 않고 같은 내용의 PUT을 생략한다', async () => {
  const api = fixture();
  const manifest = await pairV2(api);
  const key = api.context.getGitHubSyncLastContent();
  const changedTime = buffer({ ...manifest, savedAt: later });
  api.files.set(latest, changedTime);
  await api.run({ automatic: true });
  assert.deepEqual(api.rawGets, [latest]);
  assert.deepEqual(api.puts, []);
  assert.equal(api.storage.get(contentKey), gitSha(changedTime) + '|' + key);
  assert.equal(api.storage.get('at'), savedAt);

  api.context.githubSyncDirty = true;
  api.nextSavedAt = later;
  await api.run({ automatic: true });
  await api.run({ manual: true, forcePush: true });
  assert.deepEqual(api.puts, []);
  assert.equal(api.context.githubSyncDirty, false);
  assert.equal(api.storage.get('at'), later);
  assert.equal(api.storage.has(pendingKey), false);
});

test('최신본 응답이 끊겨도 다음 동기화가 v2 PENDING 지문을 복구한다', async () => {
  const api = fixture();
  await pairV2(api);
  api.context.state.scenarios[0].images.push(dataUrl(imageBytes(37)));
  api.context.githubSyncDirty = true;
  api.nextSavedAt = later;
  api.beforePut = (name, data) => {
    if (name !== latest) return;
    api.files.set(name, data);
    throw new Error('응답 끊김');
  };
  await assert.rejects(api.run({ automatic: true }), /응답 끊김/);
  const pending = JSON.parse(api.storage.get(pendingKey));
  assert.match(pending.contentKey, /^v2:/);
  api.puts.length = 0;
  api.beforePut = null;
  await api.run({ automatic: true });
  assert.equal(api.storage.get(contentKey), pending.sha + '|' + pending.contentKey);
  assert.equal(api.storage.has(pendingKey), false);
  assert.equal(api.storage.get('at'), later);
  assert.equal(api.context.githubSyncDirty, false);
  assert.deepEqual(api.puts, []);
  assert.deepEqual(api.rawGets, []);
});

test('v2에서 구버전으로 바뀌면 깨끗한 로컬도 충돌하고 수동 불러오기·업로드는 가능하다', async t => {
  for (const format of ['v1', 'legacy']) {
    await t.test(format, async () => {
      const api = fixture();
      await pairV2(api);
      const oldState = api.context.state;
      const oldSha = api.storage.get('sha');
      const other = fixture();
      const data = format === 'v1' ? largeState() : { savedAt, scenarios: [{ id: 'legacy' }], records: [], cssMacros: [] };
      const { sha } = await other.write(data);
      for (const [name, bytes] of other.files) api.files.set(name, bytes);
      const error = /동기화 충돌:[^\n]*\n구버전 화면에서 올린 데이터일 수 있습니다/;
      await assert.rejects(api.run(format === 'v1' ? { startup: true } : { automatic: true }), error);
      assert.equal(api.context.githubSyncDirty, false);
      assert.equal(api.context.state, oldState);
      assert.equal(api.storage.get('sha'), oldSha);
      assert.ok(api.rawGets.includes(latest));
      if (format === 'v1') assert.ok(api.rawGets.some(name => name.startsWith('sync-state/')));
      api.rawGets.length = 0;
      await assert.rejects(api.run({ automatic: true }), error);
      assert.deepEqual(api.rawGets, []);
      assert.deepEqual(api.puts, []);
      await assert.rejects(api.run({ manual: true }), error);
      assert.equal(api.context.state, oldState);

      if (format === 'v1') {
        await api.run({ manual: true, forcePull: true });
        assert.equal(api.storage.get('sha'), sha);
        assert.deepEqual(plain(api.context.state), data);
      } else {
        await api.run({ manual: true, forcePush: true });
        assert.deepEqual(api.puts, [latest]);
        assert.deepEqual(plain(await api.read()), { ...oldState, savedAt });
      }
    });
  }
});
