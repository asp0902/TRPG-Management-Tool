const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) new vm.Script(match[1]);
const extract = name => html.match(new RegExp(`function ${name}\\([^]*?\\n\\}`))[0];

const data = {
  basic: { playerName: 'PL', charName: 'PC', age: '20', gender: '여', occupation: '기자', lpCurrent: '0', lpMax: '8', snCurrent: '4', snMax: '6', merit: '3' },
  specialties: { curiosity: '2.정서', fear: '꿈', modifier: '-2', rootLaw: true, vio2: true, occ10: true },
  abilities: [{ name: '기습', type: '공격', specialty: '꿈', specialtyCategory: 'occ', effect: '효과', future: '보존' }],
  relations: [{ person: '조력자', shelter: true, emotion: '우정' }],
  profile: { catchphrase: '한마디', setting: '설정' },
  flashback: { flashback: '회상' },
  missionSecret: { mission: '사명', secret: '비밀' },
  notes: { notes: '메모' },
  respec: { newWorld: true, session: true, empathy: '2', other: '1' },
  items: { painkiller: '2', weapon: '-1' },
  madnessState: { current: '2', delirium: true },
  madness: [{ name: '망상', trigger: '조건', revealed: true, effect: '효과', future: 1 }],
  futureSection: { keep: true },
};
const context = {
  state: { characters: [{ id: 'character', name: 'fallback', sheets: [{ id: 'sheet', templateKey: 'insane', version: 2, data }] }] },
  SHEET_TEMPLATES: { insane: { version: 2, sections: [{ id: 'items', fields: [
    { id: 'painkiller', label: '진통제' }, { id: 'weapon', label: '무기' },
  ] }] } },
  isSheetCheckboxChecked: value => value === true || value === 1 || value === '1',
  parseCocSheetNumber: value => Number(value) || 0,
};
vm.createContext(context);
vm.runInContext(html.match(/const INSANE_SPECIALTY_COLUMNS = \[[\s\S]*?\n\];/)[0], context);
vm.runInContext([
  'countInsaneTrack', 'getInsaneTrackMax', 'isInsaneSanityMaxManual', 'getInsaneSanityMax', '_insaneTransferObject', '_insaneTransferText',
  '_insaneTransferNumber', '_cloneInsaneTransferValue', 'findInsaneTransferSkillId',
  'getInsaneSpecialtyFieldId', 'getInsaneOpenGaps', 'getCharacterSheetImage', 'getSheetApiIconUrl', 'generateInsaneSheetTransferJSON',
].map(extract).join('\n'), context);

const result = context.generateInsaneSheetTransferJSON('character', 'sheet');
assert.match(html, /id="ch-sheet-export-btn"[^>]*onclick="openCharacterSheetExportMenu\(event,this\)"[^>]*>내보내기<\/button>/);
assert.doesNotMatch(html, /id="ch-(?:coco|insane-transfer)-btn"/);
assert.equal(result.kind, 'capybara.insane-sheet');
assert.equal(result.version, 1);
assert.equal(result.data.life, 0);
assert.equal(result.data.lifeMax, 8);
assert.equal(result.data.curiosity, 1);
assert.deepEqual(Array.from(result.data.removedGaps), [true, true, false, false, false]);
assert.deepEqual(Array.from(result.data.skills), ['0:0', '5:8']);
assert.equal(result.data.fear, '5:8');
assert.equal(result.data.modifier, 0, '전체 수정치 삭제(#223): 필드는 유지, 값은 항상 0');
assert.equal(result.data.extensions.trpgManagement.sourceData.specialties.modifier, '-2', '기존 저장값은 보존');
assert.equal(result.data.rootLaw, true);
assert.equal(result.data.abilities[0].target, '꿈');
assert.equal(result.data.abilities[0].extensions.trpgManagement.specialtyCategory, 'occ');
assert.equal(result.data.abilities[0].extensions.trpgManagement.source.future, '보존');
assert.equal(result.data.people[0].shelter, true);
// 템플릿 아이템은 빈칸이어도 템플릿 순서로 모두 포함, 템플릿 밖 키는 뒤에 유지(#218)
assert.equal(JSON.stringify(result.data.items), JSON.stringify({ 진통제: 2, 무기: 0 }));
data.items = { custom: '5', painkiller: '3', blank: '' };
assert.equal(JSON.stringify(context.generateInsaneSheetTransferJSON('character', 'sheet').data.items), JSON.stringify({ 진통제: 3, 무기: 0, custom: 5 }));
// 「보상 및 기타」(other) 제외(#225): 템플릿 필드에 있어도 내보내지 않고, sourceData 에는 남는다
context.SHEET_TEMPLATES.insane.sections[0].fields.push({ id: 'other', label: '보상 및 기타' });
data.items = { painkiller: '1', other: '9' };
const noOther = context.generateInsaneSheetTransferJSON('character', 'sheet');
assert.equal(JSON.stringify(noOther.data.items), JSON.stringify({ 진통제: 1, 무기: 0 }));
assert.equal(noOther.data.extensions.trpgManagement.sourceData.items.other, '9');
context.SHEET_TEMPLATES.insane.sections[0].fields.pop();
data.items = {};
assert.equal(JSON.stringify(context.generateInsaneSheetTransferJSON('character', 'sheet').data.items), JSON.stringify({ 진통제: 0, 무기: 0 }));
data.items = { painkiller: '2', weapon: '-1' };
assert.equal(result.data.madness[0].extensions.trpgManagement.source.future, 1);
assert.equal(result.data.extensions.trpgManagement.sourceData.futureSection.keep, true);
assert.equal(vm.runInContext("findInsaneTransferSkillId('vio2')", context), '0:0');

data.specialties.fear = '사용자 정의 공포심';
const unmapped = context.generateInsaneSheetTransferJSON('character', 'sheet');
assert.equal(unmapped.data.fear, '');
assert.equal(unmapped.data.extensions.trpgManagement.fearText, '사용자 정의 공포심');

let menuItems;
const called = [];
context._openCharacterSheetId = 'character';
context.getActiveCharacterSheet = ch => ch.sheets[0];
context.tbShowCtxMenu = (x, y, items) => { menuItems = items; };
context.exportCharacterSheetHtml = () => called.push('HTML');
context.copyCharacterSheetAPI = () => called.push('API');
context.copyInsaneSheetTransfer = () => called.push('시트 API');
context.exportCharacterForTrpgSite = () => called.push('사이트');
context.copyCharacterForTrpgSite = () => called.push('사이트 복사');
vm.runInContext(extract('openCharacterSheetExportMenu'), context);
context.openCharacterSheetExportMenu({ preventDefault() {}, stopPropagation() {} }, { getBoundingClientRect: () => ({ right: 200, bottom: 100 }) });
// 코코포리아 하나로 묶고 기본형/사이코로픽션형은 하위 메뉴(#226)
assert.deepEqual(Array.from(menuItems, item => item.label), ['HTML', '코코포리아', 'TRPG 사이트']);
assert.deepEqual(Array.from(menuItems, item => !!item.disabled), [false, false, false]);
assert.deepEqual(Array.from(menuItems[1].submenu, item => item.label), ['기본형', '사이코로픽션형']);
assert.deepEqual(Array.from(menuItems[1].submenu, item => !!item.disabled), [false, false]);
menuItems[0].action(); menuItems[1].submenu.forEach(item => item.action()); menuItems[2].submenu.forEach(item => item.action());
assert.deepEqual(Array.from(menuItems[2].submenu, item => item.label), ['복사', '파일로 저장']);
assert.deepEqual(called, ['HTML', 'API', '시트 API', '사이트 복사', '사이트']);
context.state.characters[0].sheets[0].templateKey = 'coc7e';
context.openCharacterSheetExportMenu({ preventDefault() {}, stopPropagation() {} }, { getBoundingClientRect: () => ({ right: 200, bottom: 100 }) });
assert.deepEqual(Array.from(menuItems, item => !!item.disabled), [false, false, false]);
assert.deepEqual(Array.from(menuItems[1].submenu, item => !!item.disabled), [false, true], '사이코로픽션형은 인세인만');
context.state.characters[0].sheets[0].templateKey = 'generic';
context.openCharacterSheetExportMenu({ preventDefault() {}, stopPropagation() {} }, { getBoundingClientRect: () => ({ right: 200, bottom: 100 }) });
assert.deepEqual(Array.from(menuItems, item => !!item.disabled), [false, true, false], 'TRPG 사이트는 모든 시트');

// TRPG 사이트(#474): 사이트의 아델리 파일 가져오기가 읽는 { characters:[1명], characterFolders:[그 폴더] }
vm.runInContext(extract('trpgSiteCharacterPayload'), context);
const sitePayload = JSON.parse(JSON.stringify(context.trpgSiteCharacterPayload({ id: 'c1', name: '아델리', folderId: 'f2', sheets: [{ id: 's', templateKey: 'generic', data: { a: 1 } }] }, [{ id: 'f1', name: 'X' }, { id: 'f2', name: 'PC' }])));
assert.deepEqual(sitePayload, { characters: [{ id: 'c1', name: '아델리', folderId: 'f2', sheets: [{ id: 's', templateKey: 'generic', data: { a: 1 } }] }], characterFolders: [{ id: 'f2', name: 'PC' }] });
assert.deepEqual(JSON.parse(JSON.stringify(context.trpgSiteCharacterPayload({ id: 'c2', name: 'B' }, []))).characterFolders, []);

// 시트 이미지(#217): http(s) URL 만 iconUrl 로, dataURL·없음은 빈 문자열
assert.equal(result.data.iconUrl, '');
const sheetRef = context.state.characters[0].sheets[0];
sheetRef.templateKey = 'insane';
sheetRef.image = 'https://example.com/a.png';
assert.equal(context.generateInsaneSheetTransferJSON('character', 'sheet').data.iconUrl, 'https://example.com/a.png');
sheetRef.image = 'data:image/png;base64,AAAA';
assert.equal(context.generateInsaneSheetTransferJSON('character', 'sheet').data.iconUrl, '');
assert.equal(context.generateInsaneSheetTransferJSON('character', 'sheet').version, 1);
console.log('inSANe sheet transfer checks: OK');
