// 캐릭터 시트 표 항목명: 글자 12px, 가운데 정렬(#489)
const fs = require('fs'), path = require('path'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
assert.match(html, /\n\.sh-repeat-table th \{ font-size: 12px;[^}]*text-align: center;/);
console.log('sheet table head: ok');
assert.match(html, /\n\.sh-field-label \{ font-size: 12px;/, '칸 항목명 12px(#490)');
assert.match(html, /\n\.sh-section-hd \{ padding: 9px 14px; background: #f8f8f8; border-bottom: 1px solid #ebebeb; font-size: 14px;/, '카테고리명 14px(#491)');
