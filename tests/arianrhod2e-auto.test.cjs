// 아리안로드 2E 자동 계산(#471): 내장 종족·클래스 표, 레벨 업 HP/MP, 세션 기록, 특수 판정
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8').replace(/\r\n/g, '\n');
const cut = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const ctx = { state: { dataSheets: [] }, ds_isDataRow: r => !r.isCategory && !r.isMemo };
vm.createContext(ctx);
vm.runInContext([cut('const _ARIANRHOD2E_ABILITIES', 'function renderArianrhod2eAbilityInput'), cut('function _ar2eNormText', 'function renderArianrhod2eRaceField'), cut('function ar2eInt', 'function ar2eSummaryHtml')].join('\n') + ';this.keys=_ARIANRHOD2E_ABILITIES.map(a=>a.key)', ctx);
const mk = (race, main, support, ab, extra) => Object.assign({ classes: { race, mainClass: main, supportClass: support }, abilities: ab || {} }, extra);
const mods = d => { const m = ctx._ar2eAbilityMods(d); return ctx.keys.map(k => m[k]).join(); };
// 참고 시트 세 캐릭터(1레벨)와 같은 값
const doolgi = mk('엘다난', '워리어', '버서커', { str_baseBonus: '4', dex_baseBonus: '1', spr_plus: '3' });
assert.equal(mods(doolgi), '5,5,3,3,3,4,2');
assert.equal(ctx._ar2eCalcVitalMax(doolgi, 'hp'), 37); assert.equal(ctx._ar2eCalcVitalMax(doolgi, 'mp'), 33);
const adeli = mk('휴린', '메이지', '메이지', { int_plus: '3', sns_plus: '2', luc_plus: '-3' });
assert.equal(mods(adeli), '3,3,2,5,5,4,2');
assert.equal(ctx._ar2eCalcVitalMax(adeli, 'hp'), 29); assert.equal(ctx._ar2eCalcVitalMax(adeli, 'mp'), 34);
const sample = mk('휴린', '워리어', '워리어', { str_baseBonus: '3', dex_baseBonus: '3', agi_baseBonus: '1', sns_baseBonus: '1' });
assert.equal(mods(sample), '6,6,5,2,3,2,3');
assert.equal(ctx._ar2eCalcVitalMax(sample, 'hp'), 12 + 13 + 13); // 참고 「예시」 탭의 41 은 기본 추가치를 두 번 더한 값(다른 탭·원본 양식은 한 번) assert.equal(ctx._ar2eCalcVitalMax(sample, 'mp'), 28);
// 레벨: 직접 입력 우선, 비어 있으면 1 + 레벨 업 체크. 메인 클래스 상승치 × (레벨 - 1)
const log = [{ growth: '10', gold: '1,200', fate: '1', levelUp: true }, { growth: '5', gold: '300', levelUp: false }, { levelUp: 'true' }, { growth: '' }, null];
const up = mk('휴린', '메이지', '워리어', {}, { growthLog: log });
assert.equal(ctx.ar2eLevel(up), 3);
assert.equal(JSON.stringify(ctx.ar2eGrowthTotals(up)), '{"growth":15,"gold":1500,"fate":1,"levelUps":2,"sl":5}');
assert.equal(ctx._ar2eCalcVitalMax(up, 'hp'), 9 + 10 + 13 + 4 * 2); assert.equal(ctx._ar2eCalcVitalMax(up, 'mp'), 8 + 13 + 10 + 7 * 2);
up.classes.totalLevel = '2'; assert.equal(ctx.ar2eLevel(up), 2); assert.equal(ctx._ar2eCalcVitalMax(up, 'hp'), 36);
up.classes.totalLevel = '0'; assert.equal(ctx.ar2eLevel(up), 1); assert.equal(ctx.ar2eLevel({}), 1); assert.equal(ctx.ar2eLevel(null), 1);
// 참고 시트 수식(#472): 최대 페이트 = 6/5 + 페이트 합, SL 상한 = 8 + 레벨 업(3, 페이트·클래스 체인지면 2) + 일반 스킬 수. 직접 입력 우선
assert.equal(ctx.ar2eFateMax(up), 6); assert.equal(ctx.ar2eFateMax(adeli), 6);
assert.equal(ctx.ar2eSlCap(up), 13); assert.equal(ctx.ar2eSlCap({}), 8);
assert.equal(ctx.ar2eSlCap({ growthLog: [{ levelUp: true, classChange: '닌자' }, { levelUp: true, classChange: '-', fate: '0' }, { generalSkill: '1' }, { generalSkill: '-' }, { fate: '1' }] }), 8 + 2 + 3 + 1);
assert.equal(ctx.ar2eSlCap(Object.assign({ skillMeta: { slCap: '20' } }, up)), 20);
up.combat = { fateMax: '9' }; assert.equal(ctx.ar2eFateMax(up), 9); delete up.combat;
// 내장 표는 직접 입력한 기본치를 덮지 않고, 모르는 종족·클래스는 기존처럼 직접 입력
assert.equal(ctx._ar2eAbilityPartsOf(mk('휴린', '', '', { str_base: '12' }), 'str').total, 12);
assert.equal(ctx._ar2eAbilityPartsOf(mk('자작 종족', '', '', { str_base: '7' }), 'str').total, 7);
assert.equal(ctx._ar2eGetClassModifierRecord('자작'), null); assert.equal(ctx._ar2eGetRaceRecord('toString'), null);
// 데이터 시트가 있으면 그 값 우선, 없는 상승치 열만 내장 값으로
const col = (id, name) => ({ id, name });
ctx.state.dataSheets = [{ title: '아리안로드RPG 2E 클래스', sheets: [{ name: '클래스 수정표', columns: [col('c', '클래스'), col('s', '근력'), col('h', '초기 HP'), col('m', '초기 MP')], rows: [{ cells: { c: '메이지', s: '2', h: '20', m: '30' } }] }] }];
const rec = ctx._ar2eGetClassModifierRecord('메이지').values;
assert.deepEqual([rec.str, rec.initialHp, rec.initialMp, rec.hpGrowth, rec.mpGrowth], [2, 20, 30, 4, 7]);
assert.equal(ctx._ar2eGetClassModifierRecord('버서커').values.initialHp, 13, '시트에 없는 클래스는 내장 표');
ctx.state.dataSheets[0].sheets[0].columns.push(col('g', 'HP 상승치')); ctx.state.dataSheets[0].sheets[0].rows[0].cells.g = '9';
assert.equal(ctx._ar2eGetClassModifierRecord('메이지').values.hpGrowth, 9); assert.equal(ctx._ar2eGetClassModifierRecord('메이지').values.initialHp, 20);
// 특수 판정
const sp = ctx.ar2eSpecialTotals({ specialChecks: { trapDisarmDice: '1', dangerMod: '2', songMod: '-1' } }, { str: 5, dex: 3, sns: 5, spr: 4, int: 5 });
const by = k => sp.find(c => c.key === k);
assert.equal(sp.length, 10);
assert.equal(by('trapDisarm').text, '3D+3'); assert.equal(by('trapDisarm').command, '3D+{재주} 트랩 해제');
assert.equal(by('danger').text, '2D+7'); assert.equal(by('danger').command, '2D+{감지}+2 위험 감지');
assert.equal(by('song').command, '2D+{정신}-1 주가 판정'); assert.equal(by('climb').command, '2D+{근력} 등반 판정');
console.log('arianrhod2e auto: ok');
