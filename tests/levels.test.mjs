// Checks the levels against the board and jump rules taken from index.html itself.
// Solutions are searched for here on every run and never written down.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const start = html.indexOf('const N = 7;');
const end = html.indexOf('/* ---------- text ---------- */');
const { CELLS, NAME, PARITY, FAM, JUMPS, LEVELS, anyTouch, WEIGHT_COPIES, undosToWin } =
  new Function(`${html.slice(start, end)}; return { CELLS, NAME, PARITY, FAM, JUMPS, LEVELS, anyTouch, WEIGHT_COPIES, undosToWin };`)();

/* A board is a BigInt with one bit per hole. */
const bit = i => 1n << BigInt(i);
const boardOf = L => {
  const moves = JUMPS.filter(({ a, m, b }) => L.open[a] && L.open[m] && L.open[b])
    .map(({ a, m, b }) => ({ from: bit(a) | bit(m), to: bit(b), all: bit(a) | bit(m) | bit(b) }));
  return {
    holes: L.open.filter(Boolean).length,
    full: L.open.reduce((s, o, i) => (o ? s | bit(i) : s), 0n),
    forward: s => moves.filter(j => (s & j.all) === j.from).map(j => s ^ j.all),
    backward: s => moves.filter(j => (s & j.all) === j.to).map(j => s ^ j.all),
  };
};

/* Every board with `stones` stones that can still finish on `hole`. */
function boardsBefore(B, hole, stones) {
  let layer = new Set([bit(hole)]);
  for (let n = 1; n < stones; n++) layer = new Set([...layer].flatMap(B.backward));
  return layer;
}

/* Play forward from the start, keeping a limited number of tidy boards per jump, until one is known to finish. */
const cost = CELLS.map(({ r, c }) => (r - 3) ** 2 + (c - 3) ** 2);
function rate(s) {
  let sum = 0;
  for (let i = 0; i < CELLS.length; i++) if (s & bit(i)) sum += cost[i];
  return sum;
}
function canFinishOn(L, endHole, width = 1500) {
  const B = boardOf(L);
  const meet = Math.min(8, B.holes >> 1);
  const goal = boardsBefore(B, endHole, meet);
  let layer = [B.full ^ bit(L.hole)];
  for (let n = B.holes - 1; n > meet; n--) {
    layer = [...new Set(layer.flatMap(B.forward))].map(s => [rate(s), s]).sort((x, y) => x[0] - y[0]).slice(0, width).map(x => x[1]);
  }
  return layer.some(s => goal.has(s));
}

test('levels on the full board cover every kind of starting hole exactly once', () => {
  const kind = ({ r, c }) => [Math.abs(r - 3), Math.abs(c - 3)].sort().join();
  const kinds = LEVELS.filter(L => !L.rows).map(L => kind(CELLS[L.hole]));
  assert.equal(new Set(kinds).size, kinds.length);
  assert.deepEqual(new Set(kinds), new Set(CELLS.map(kind)));
});

test('every level has its own id and label, and ids already used in saved games are still there', () => {
  for (const key of ['id', 'label']) assert.equal(new Set(LEVELS.map(L => L[key])).size, LEVELS.length);
  for (const id of ['c3', 'c2', 'c1', 'd3', 'd4', 'd2', 'd1']) {
    const L = LEVELS.find(x => x.id === id);
    assert.ok(L && !L.rows && L.start === id, id);
  }
});

test('each level counts its own black and white stones', () => {
  for (const L of LEVELS) {
    assert.equal(NAME[L.hole], L.start);
    assert.ok(L.open[L.hole], L.id);
    assert.equal(L.stones.b + L.stones.w, L.open.filter(Boolean).length - 1);
    const own = PARITY.filter((p, i) => L.open[i] && p === PARITY[L.hole]).length;
    assert.equal(L.stones[PARITY[L.hole]], own - 1);
  }
});

test('a dead end knows whether any two stones sit side by side', () => {
  const touch = (...holes) => anyTouch(i => holes.includes(NAME[i]));
  assert.equal(touch('d2', 'c4', 'e4', 'd5'), false);
  assert.equal(touch('c3', 'd3'), true);
  assert.equal(touch('d6', 'd7'), true);
  assert.equal(touch('c3', 'd4'), false);   // diagonal neighbors do not count
  assert.equal(touch('d4'), false);
});

test('no jump can raise the total of a weighting used to spot lost boards', () => {
  for (const w of WEIGHT_COPIES) for (const { a, m, b } of JUMPS) assert.ok(w[a] + w[m] >= w[b]);
});

/* Play at random to a dead end, the same games on every run. */
function deadGame(L, seed) {
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (;;) {
    const on = L.open.map((o, i) => o && i !== L.hole);
    const played = [];
    for (;;) {
      const can = JUMPS.map((_, j) => j).filter(j => on[JUMPS[j].a] && on[JUMPS[j].m] && !on[JUMPS[j].b] && L.open[JUMPS[j].b]);
      if (!can.length) break;
      const j = can[Math.floor(rnd() * can.length)];
      on[JUMPS[j].a] = on[JUMPS[j].m] = false;
      on[JUMPS[j].b] = true;
      played.push(j);
    }
    if (on.filter(Boolean).length > 1) return played;
  }
}
const countUndos = (L, played) => { const it = undosToWin(L, played); let r; do r = it.next(); while (!r.done); return r.value; };

test('on small boards the undo count after a dead end is exactly the closest board that can be won', () => {
  for (const L of LEVELS.filter(x => x.open.filter(Boolean).length <= 21)) {
    const B = boardOf(L);
    const lost = new Set();
    const canWin = s => {   // plain search, without any of the game's shortcuts
      if ((s & (s - 1n)) === 0n) return !L.bonus || s === bit(L.hole);
      if (lost.has(s)) return false;
      if (B.forward(s).some(canWin)) return true;
      lost.add(s);
      return false;
    };
    for (let seed = 1; seed <= 12; seed++) {
      const played = deadGame(L, seed * 7919);
      const boards = [B.full ^ bit(L.hole)];
      for (const j of played) boards.push(boards[boards.length - 1] ^ bit(JUMPS[j].a) ^ bit(JUMPS[j].m) ^ bit(JUMPS[j].b));
      let k = played.length;
      while (!canWin(boards[k])) k--;
      assert.equal(countUndos(L, played), played.length - k, `${L.id}, game ${seed}`);
    }
  }
});

test('on every level the undo count stays within the game', () => {
  for (const L of LEVELS) {
    const played = deadGame(L, 12345);
    const n = countUndos(L, played);
    assert.ok(n >= 1 && n <= played.length, L.id);
  }
});

test('the starting hole is a finish the three colors allow', () => {
  for (const L of LEVELS) {
    for (const f of ['u', 'v']) {
      const count = [0, 0, 0];
      CELLS.forEach((_, i) => { if (L.open[i] && i !== L.hole) count[FAM[f][i]]++; });
      const jumps = count[0] + count[1] + count[2] - 1;
      const flipped = count.map(n => (n + jumps) % 2);   // one flip per jump
      assert.deepEqual(flipped, [0, 1, 2].map(k => (k === FAM[f][L.hole] ? 1 : 0)));
    }
  }
});

test('the fewest-move numbers are consistent', () => {
  for (const L of LEVELS) {
    assert.ok(L.best <= L.home, L.id);
    if (L.bonus || L.only) assert.equal(L.best, L.home, L.id);
  }
});

for (const L of LEVELS) {
  test(`${L.bonus ? 'bonus' : 'level'} ${L.label} can be solved, ending on ${L.start}`, () => {
    assert.ok(canFinishOn(L, L.hole));
  });
}
