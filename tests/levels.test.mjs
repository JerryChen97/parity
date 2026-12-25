// Checks the levels against the board and jump rules taken from index.html itself.
// Solutions are searched for here on every run and never written down.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('const N = 7;');
const end = html.indexOf('/* ---------- text ---------- */');
const { CELLS, NAME, PARITY, FAM, JUMPS, LEVELS } =
  new Function(`${html.slice(start, end)}; return { CELLS, NAME, PARITY, FAM, JUMPS, LEVELS };`)();

/* A board is a BigInt with one bit per hole. */
const bit = i => 1n << BigInt(i);
const FULL = bit(CELLS.length) - 1n;
const MOVES = JUMPS.map(({ a, m, b }) => ({ from: bit(a) | bit(m), to: bit(b), all: bit(a) | bit(m) | bit(b) }));
const forward = s => MOVES.filter(j => (s & j.all) === j.from).map(j => s ^ j.all);
const backward = s => MOVES.filter(j => (s & j.all) === j.to).map(j => s ^ j.all);

/* Every board with `stones` stones that can still finish on `hole`. */
function boardsBefore(hole, stones) {
  let layer = new Set([bit(hole)]);
  for (let n = 1; n < stones; n++) layer = new Set([...layer].flatMap(backward));
  return layer;
}

/* Play forward from the start, keeping a limited number of tidy boards per jump, until one is known to finish. */
const cost = CELLS.map(({ r, c }) => (r - 3) ** 2 + (c - 3) ** 2);
function rate(s) {
  let sum = 0;
  for (let i = 0; i < CELLS.length; i++) if (s & bit(i)) sum += cost[i];
  return sum;
}
function canFinishOn(startHole, endHole, meet = 8, width = 1500) {
  const goal = boardsBefore(endHole, meet);
  let layer = [FULL ^ bit(startHole)];
  for (let n = CELLS.length - 1; n > meet; n--) {
    layer = [...new Set(layer.flatMap(forward))].map(s => [rate(s), s]).sort((x, y) => x[0] - y[0]).slice(0, width).map(x => x[1]);
  }
  return layer.some(s => goal.has(s));
}

test('the levels cover every kind of starting hole exactly once', () => {
  const kind = ({ r, c }) => [Math.abs(r - 3), Math.abs(c - 3)].sort().join();
  const kinds = LEVELS.map(L => kind(CELLS[L.hole]));
  assert.equal(new Set(kinds).size, kinds.length);
  assert.deepEqual(new Set(kinds), new Set(CELLS.map(kind)));
  assert.equal(new Set(LEVELS.map(L => L.label)).size, LEVELS.length);
});

test('each level counts its own black and white stones', () => {
  for (const L of LEVELS) {
    assert.equal(NAME[L.hole], L.id);
    assert.equal(L.stones.b + L.stones.w, CELLS.length - 1);
    const own = PARITY.filter(p => p === PARITY[L.hole]).length;
    assert.equal(L.stones[PARITY[L.hole]], own - 1);
  }
});

test('the starting hole is a finish the three colors allow', () => {
  for (const L of LEVELS) {
    for (const f of ['u', 'v']) {
      const count = [0, 0, 0];
      CELLS.forEach((_, i) => { if (i !== L.hole) count[FAM[f][i]]++; });
      const flipped = count.map(n => (n + CELLS.length - 2) % 2);   // one flip per jump
      assert.deepEqual(flipped, [0, 1, 2].map(k => (k === FAM[f][L.hole] ? 1 : 0)));
    }
  }
});

test('the fewest-move numbers are consistent', () => {
  for (const L of LEVELS) {
    assert.ok(L.best <= L.home, L.id);
    if (L.bonus) assert.equal(L.best, L.home, L.id);
  }
});

for (const L of LEVELS) {
  test(`${L.bonus ? 'bonus' : 'level'} ${L.label} can be solved, ending on ${L.id}`, () => {
    assert.ok(canFinishOn(L.hole, L.hole));
  });
}
