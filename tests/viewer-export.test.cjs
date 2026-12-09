// 읽기 전용 보기 파일(#518)
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => { const i = html.indexOf(a); assert.ok(i >= 0, a); return html.slice(i, html.indexOf(b, i + a.length)); };
assert.match(html, /const TRPG_VIEWER = \(typeof window !== 'undefined' && window\.__TRPG_VIEWER__/);
assert.ok(cut('function persist(options = {}) {', '\n}').includes('if (TRPG_VIEWER) return;'), 'persist 저장 안 함');
assert.ok(cut('async function persistNow() {', '\n}').includes('if (TRPG_VIEWER)'), 'persistNow 저장 안 함');
const loadSrc = cut('async function load() {', '\n}');
assert.ok(loadSrc.includes('applyStatePayload(TRPG_VIEWER.data)'), '내 저장소 대신 파일 데이터');
const domReady = loadSrc.indexOf('DOMContentLoaded');
assert.ok(domReady >= 0 && domReady < loadSrc.indexOf('applyStatePayload(TRPG_VIEWER.data)'), '스크립트 끝난 뒤 적용(아래쪽 var 미정의 방지)');
const boot = cut('async function bootstrapApp() {', '\n}');
assert.ok(boot.includes('!TRPG_VIEWER) { await multiStart()') && boot.includes('!TRPG_VIEWER && multiIsLeader()) startLeaderDuties()'), '여러 창·동기화·자동 백업 시작 안 함');
const exp = cut('async function exportViewerFile() {', '\nfunction startViewerMode');
assert.ok(exp.includes(".replace(/</g, '\\\\u003c')"), '데이터 안 </script> 이스케이프');
assert.ok(exp.includes("APP_STATE_KNOWN_KEYS.includes(key)"), '알 수 없는 키 제외');
assert.ok(!/<\/script>/.test(exp), '스크립트 안에 닫는 태그 문자열 없음');
assert.ok(html.includes('onclick="exportViewerFile()"') && html.includes('body.trpg-viewer .sidebar-footer'));
// 내보낸 파일 조립 흉내: 데이터에 </script> 가 있어도 스크립트가 닫히지 않는다
const json = JSON.stringify({ data: { scenarios: [{ title: '</script><b>x' }] } }).replace(/</g, '\\u003c');
assert.ok(!json.includes('</script>') && JSON.parse(json).data.scenarios[0].title === '</script><b>x');
console.log('viewer export: ok');
