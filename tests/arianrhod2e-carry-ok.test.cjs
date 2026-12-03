// 아리안로드 휴대 중량: 한도보다 적으면 파란색(.ok)(#505), 넘으면 빨강(.warn), 같으면 기본색
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
assert.match(html, /\.sh-ar2-sum\.ok \{ color: #2563eb; \}/);
assert.match(html, /warn: carry\.overCarry, ok: carry\.carry < carry\.limit \}/);
assert.match(html, /\(t\[key\]\.warn \? ' warn' : t\[key\]\.ok \? ' ok' : ''\)/, '처음 그릴 때');
assert.match(html, /el\.classList\.toggle\('ok', !t\[key\]\.warn && !!t\[key\]\.ok\)/, '입력 중 갱신');
console.log('arianrhod2e carry ok: ok');
