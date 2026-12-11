export const SIZE = 6;
export const TARGET_STEPS = 18;
export const SIGNAL_COUNT = 4;
export const START = 0;
export const FINISH = SIZE * SIZE - 1;

export type Puzzle = {
  date: string;
  dayNumber: number;
  signals: number[];
  blocked: number[];
  solution: number[];
};

export function dateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function hash(value: string): number {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function random(seed: number): () => number {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function neighbors(index: number): number[] {
  const row = Math.floor(index / SIZE);
  const column = index % SIZE;
  return [
    row > 0 ? index - SIZE : -1,
    column < SIZE - 1 ? index + 1 : -1,
    row < SIZE - 1 ? index + SIZE : -1,
    column > 0 ? index - 1 : -1,
  ].filter((cell) => cell >= 0);
}

function distance(a: number, b: number): number {
  return Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) + Math.abs((a % SIZE) - (b % SIZE));
}

function shuffle<T>(values: T[], nextRandom: () => number): T[] {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

export function makePuzzle(date: string): Puzzle {
  const nextRandom = random(hash(`threadline-v1:${date}`));
  const route = [START];
  const visited = new Set(route);

  function extend(): boolean {
    const steps = route.length - 1;
    const current = route[route.length - 1];
    if (steps === TARGET_STEPS) return current === FINISH;
    const options = shuffle(neighbors(current), nextRandom);
    for (const cell of options) {
      if (visited.has(cell) || (cell === FINISH && steps + 1 !== TARGET_STEPS)) continue;
      const remaining = TARGET_STEPS - steps - 1;
      const minimum = distance(cell, FINISH);
      if (minimum > remaining || (remaining - minimum) % 2 !== 0) continue;
      route.push(cell);
      visited.add(cell);
      if (extend()) return true;
      route.pop();
      visited.delete(cell);
    }
    return false;
  }

  if (!extend()) throw new Error('Unable to create today’s puzzle.');
  const signals = [3, 7, 11, 15].map((step) => route[step]);
  const free = Array.from({ length: SIZE * SIZE }, (_, index) => index).filter((cell) => !visited.has(cell));
  const blocked = shuffle(free, nextRandom).slice(0, 6).sort((a, b) => a - b);
  const epoch = Date.parse(`${date}T00:00:00Z`);
  const firstDay = Date.parse('2026-12-10T00:00:00Z');
  return { date, dayNumber: Math.floor((epoch - firstDay) / 86400000) + 1, signals, blocked, solution: route };
}

export function nextSignal(path: number[], signals: number[]): number {
  return signals.findIndex((signal) => !path.includes(signal)) + 1 || SIGNAL_COUNT + 1;
}

export function findCompletion(puzzle: Puzzle, path: number[]): number[] | null {
  const visited = new Set(path);
  const fullPath = [...path];
  const blocked = new Set(puzzle.blocked);

  function search(): boolean {
    const steps = fullPath.length - 1;
    const current = fullPath[fullPath.length - 1];
    if (steps === TARGET_STEPS) return current === FINISH && nextSignal(fullPath, puzzle.signals) === SIGNAL_COUNT + 1;
    const expected = nextSignal(fullPath, puzzle.signals);
    const options = neighbors(current).sort((a, b) => distance(a, FINISH) - distance(b, FINISH));
    for (const cell of options) {
      if (visited.has(cell) || blocked.has(cell)) continue;
      if (cell === FINISH && steps + 1 !== TARGET_STEPS) continue;
      const signal = puzzle.signals.indexOf(cell) + 1;
      if (signal && signal !== expected) continue;
      const remaining = TARGET_STEPS - steps - 1;
      const minimum = distance(cell, FINISH);
      if (minimum > remaining || (remaining - minimum) % 2 !== 0) continue;
      fullPath.push(cell);
      visited.add(cell);
      if (search()) return true;
      visited.delete(cell);
      fullPath.pop();
    }
    return false;
  }
  return search() ? fullPath : null;
}
