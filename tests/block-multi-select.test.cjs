const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'TRPG 작업 관리 도구.html'), 'utf8');
function section(start, end) {
  const from = html.indexOf(start);
  const to = html.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, start);
  return html.slice(from, to);
}

const elements = [];
function element(parentElement, classes = [], dataset = {}) {
  const names = new Set(classes);
  const el = {
    dataset, parentElement, isConnected: true,
    classList: {
      add: (...values) => values.forEach(value => names.add(value)),
      remove: (...values) => values.forEach(value => names.delete(value)),
      contains: name => names.has(name),
    },
    matches: selector => selector.split(', ').some(part => {
      if (part === '.block[data-id]') return names.has('block') && !!dataset.id;
      return part.startsWith('.') ? part.slice(1).split('.').every(name => names.has(name)) : names.has(part);
    }),
    closest: selector => el.matches(selector) ? el : parentElement?.closest(selector),
    contains: node => node === el || !!node?.parentElement && el.contains(node.parentElement),
    querySelectorAll: selector => elements.filter(node => node !== el && el.contains(node) && node.matches(selector)),
    querySelector: selector => el.querySelectorAll(selector)[0],
    getClientRects: () => el.isConnected ? [{}] : [],
    blur: () => { document.activeElement = body; },
  };
  elements.push(el);
  return el;
}

const listeners = new Map();
const body = element(null);
const panel = element(body, ['active']);
const scriptBlocks = element(panel);
const rulebook = element(body);
const rbBlocks = element(rulebook);
const outside = element(body, ['input']);
const scriptCid = 'blocks-container';
const rulebookCid = 'rb-blocks-container';
const a = element(scriptBlocks, ['block'], { id: 'a', cid: scriptCid });
const b = element(scriptBlocks, ['block'], { id: 'b', cid: scriptCid });
const child = element(b, ['block'], { id: 'child', cid: scriptCid });
const c = element(scriptBlocks, ['block'], { id: 'c', cid: scriptCid });
const r = element(rbBlocks, ['block'], { id: 'r', cid: rulebookCid });
const s = element(rbBlocks, ['block'], { id: 's', cid: rulebookCid });
const caret = element(a);
const handle = element(child, ['block-drag-handle']);
const link = element(c, ['a']);
const action = element(c, ['button']);
const ids = { 'panel-body': panel, 'rb-chapter-content': rulebook, [scriptCid]: scriptBlocks, [rulebookCid]: rbBlocks };
const document = {
  body, activeElement: caret,
  getElementById: id => ids[id],
  querySelectorAll: body.querySelectorAll,
  addEventListener: (type, listener, capture) => {
    assert.equal(capture, true);
    listeners.set(type, listener);
  },
};
const selection = { anchorNode: caret, removeAllRanges() { this.anchorNode = null; } };
// Model order differs from rendered order to exercise Shift's DOM ordering.
const blocks = [{ id: 'c' }, { id: 'a' }, { id: 'b', children: [{ id: 'child' }] }];
const rbModel = [{ id: 'r' }, { id: 's' }];
const commits = [];
const context = {
  document, window: { getSelection: () => selection }, Node: { TEXT_NODE: 3 },
  currentPage: 'script', lastFocusedTA: caret, _savedFormatSel: {}, savedCERange: {}, savedFormatTarget: {},
  getRootBlockListByCid: cid => ({ blocks: cid === scriptCid ? blocks : rbModel }),
  getScriptBlockTreeItems: function walk(items) {
    return items.flatMap(block => [block, ...walk(block.children || [])]);
  },
  getBlockArrayInfo(id, cid) {
    function find(array) {
      const index = array.findIndex(block => block.id === id);
      if (index >= 0) return { array, index, rootCid: cid };
      return array.map(block => find(block.children || [])).find(Boolean);
    }
    return find(cid === scriptCid ? blocks : rbModel);
  },
  commitBlockTreeChange: (key, cid) => commits.push([key, cid]),
  renderRootBlocksByCid() {},
  clearBlockSelection: () => elements.forEach(el => el.classList.remove('selected')),
  selectBlock() {}, tbCloseCtxMenu() {}, tbCellSelClear() {},
};
vm.createContext(context);
vm.runInContext([
  section('// BLOCK RANGE SELECTION', 'function rpMoveUp'),
  section('function getSelectedBlockRangeRoots', 'function copyBlock'),
  section('function delBlock(', 'function delEnding('),
  section('function isBlockRangeKeyboardTarget', "document.addEventListener('copy'"),
].join('\n'), context);

function dispatch(type, target, keys = {}) {
  const event = {
    target, button: 0, detail: 1, ...keys,
    preventDefault() { this.prevented = true; },
    stopImmediatePropagation() { this.stopped = true; },
  };
  listeners.get(type)(event);
  return event;
}
const selected = () => Array.from(vm.runInContext('blockRangeSelectedIds', context));
function modifierClick(target, keys) {
  const down = dispatch('mousedown', target, keys);
  assert.ok(down.prevented && down.stopped);
  const click = dispatch('click', target);
  assert.ok(click.prevented && click.stopped);
  assert.equal(dispatch('click', target).stopped, undefined);
}

assert.equal(context.getBlockRangeContainer(), panel);
assert.equal(context.getRangeSelectableBlock({ nodeType: 3, parentElement: caret }), a);
assert.equal(context.getRangeSelectableBlock(r), null);
assert.equal(context.isBlockRangeKeyboardTarget(panel), true);
document.activeElement = outside;
assert.equal(context.isBlockRangeKeyboardTarget(panel), false);
document.activeElement = caret;

modifierClick(handle, { ctrlKey: true });
assert.deepEqual(selected(), ['child']);
assert.equal(document.activeElement, body);
assert.equal(selection.anchorNode, null);
for (const key of ['lastFocusedTA', '_savedFormatSel', 'savedCERange', 'savedFormatTarget']) assert.equal(context[key], null);
modifierClick(c, { metaKey: true });
assert.deepEqual(selected(), ['child', 'c']);
assert.equal(dispatch('mousedown', link, { ctrlKey: true }).stopped, undefined);
assert.equal(dispatch('mousedown', action, { ctrlKey: true }).stopped, undefined);
assert.equal(dispatch('mousedown', b, { button: 2, ctrlKey: true }).stopped, undefined);
modifierClick(c, { ctrlKey: true });
assert.deepEqual(selected(), ['child']);
assert.ok(c.classList.contains('range-select-anchor'));
assert.equal(dispatch('mousedown', c, { shiftKey: true }).stopped, undefined);
modifierClick(b, { shiftKey: true });
assert.deepEqual(selected(), ['b', 'child', 'c']);
assert.deepEqual(Array.from(context.getSelectedBlockRangeRoots('child', scriptCid), item => item.id), ['b', 'c']);

context.clearBlockRangeSelection();
assert.equal(dispatch('mousedown', c, { shiftKey: true }).stopped, undefined);
document.activeElement = caret;
assert.equal(dispatch('mousedown', caret, { shiftKey: true }).stopped, undefined);
modifierClick(b, { shiftKey: true });
assert.deepEqual(selected(), ['a', 'b']);
context.delBlock('c', scriptCid);
assert.deepEqual(blocks.map(block => block.id), ['a', 'b']);
assert.deepEqual(commits.pop(), ['block:c:delete', scriptCid]);

context.clearBlockRangeSelection();
panel.classList.remove('active');
assert.equal(context.getBlockRangeContainer(), null);
context.currentPage = 'rulebook';
assert.equal(context.getBlockRangeContainer(), rulebook);
assert.equal(context.getRangeSelectableBlock(a), null);
modifierClick(r, { ctrlKey: true });
assert.deepEqual(selected(), ['r']);
assert.equal(context.deleteSelectedBlockRange(), true);
assert.deepEqual(rbModel.map(block => block.id), ['s']);
assert.deepEqual(commits.pop(), ['blocks:range:delete', rulebookCid]);

modifierClick(s, { ctrlKey: true });
s.isConnected = false;
assert.equal(context.deleteSelectedBlockRange(), false);
assert.deepEqual(selected(), []);
assert.deepEqual(rbModel.map(block => block.id), ['s']);
context.currentPage = 'music';
assert.equal(context.getBlockRangeContainer(), null);
console.log('block multi-select VM checks: OK');
