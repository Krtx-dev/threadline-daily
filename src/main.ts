import './style.css';
import { dateKey, findCompletion, makePuzzle, neighbors, nextSignal, FINISH, SIGNAL_COUNT, SIZE, START, TARGET_STEPS, type Puzzle } from './puzzle';

type SavedGame = { path: number[]; solved: boolean; hints: number };

const app = document.querySelector<HTMLDivElement>('#app')!;
let puzzle: Puzzle = makePuzzle(dateKey());
let game = loadGame();
let message = 'Choose a square next to Start to begin.';
let hintCell: number | null = null;
let showHelp = false;

function storageKey(date = puzzle.date): string { return `threadline:v1:${date}`; }

function loadGame(): SavedGame {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey()) || 'null') as SavedGame | null;
    if (stored && Array.isArray(stored.path) && stored.path[0] === START && stored.path.every((cell) => Number.isInteger(cell) && cell >= 0 && cell < SIZE * SIZE)) {
      return { path: stored.path, solved: Boolean(stored.solved), hints: Number(stored.hints) || 0 };
    }
  } catch { /* A damaged save starts a fresh game. */ }
  return { path: [START], solved: false, hints: 0 };
}

function saveGame(): void { localStorage.setItem(storageKey(), JSON.stringify(game)); }

function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en', { timeZone: 'UTC', weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(`${date}T12:00:00Z`));
}

function tileLabel(index: number): string {
  const coordinate = `${String.fromCharCode(65 + index % SIZE)}${Math.floor(index / SIZE) + 1}`;
  if (index === START) return `${coordinate}, Start`;
  if (index === FINISH) return `${coordinate}, Finish`;
  const signal = puzzle.signals.indexOf(index);
  if (signal >= 0) return `${coordinate}, signal ${signal + 1}`;
  if (puzzle.blocked.includes(index)) return `${coordinate}, blocked`;
  return coordinate;
}

function setMessage(value: string): void {
  message = value;
  const status = document.querySelector<HTMLElement>('#game-message');
  if (status) status.textContent = value;
}

function selectCell(cell: number): void {
  if (game.solved) return;
  const path = game.path;
  const current = path[path.length - 1];
  if (path.length > 1 && cell === path[path.length - 2]) { undo(); return; }
  if (!neighbors(current).includes(cell)) { setMessage('Choose a square beside the end of your route.'); return; }
  if (puzzle.blocked.includes(cell)) { setMessage('That square is blocked. Find another way.'); return; }
  if (path.includes(cell)) { setMessage('Your route cannot cross itself.'); return; }
  const signal = puzzle.signals.indexOf(cell) + 1;
  if (signal && signal !== nextSignal(path, puzzle.signals)) { setMessage(`Visit signal ${nextSignal(path, puzzle.signals)} first.`); return; }
  if (cell === FINISH && (path.length !== TARGET_STEPS || nextSignal(path, puzzle.signals) !== SIGNAL_COUNT + 1)) {
    setMessage(`Finish after all four signals and exactly ${TARGET_STEPS} steps.`); return;
  }
  if (path.length - 1 >= TARGET_STEPS) { setMessage('You have used all 18 steps. Undo to try another route.'); return; }
  path.push(cell);
  hintCell = null;
  if (cell === FINISH) {
    game.solved = true;
    message = game.hints ? 'Route complete. Nicely done.' : 'Perfect route. No hints needed.';
  } else if (signal) {
    message = signal === SIGNAL_COUNT ? 'All signals found. Reach Finish in 18 steps.' : `Signal ${signal} found. Now find signal ${signal + 1}.`;
  } else {
    message = 'Keep going. Your route is taking shape.';
  }
  saveGame();
  render();
}

function undo(): void {
  if (game.solved) return;
  if (game.path.length <= 1) { setMessage('You are already at Start.'); return; }
  game.path.pop();
  hintCell = null;
  message = 'One step undone.';
  saveGame();
  render();
}

function reset(): void {
  if (game.solved) return;
  game.path = [START];
  hintCell = null;
  message = 'Fresh route. Choose a square beside Start.';
  saveGame();
  render();
}

function hint(): void {
  if (game.solved) return;
  const completion = findCompletion(puzzle, game.path);
  if (!completion) {
    setMessage('This route cannot finish in 18 steps. Undo a step and try again.');
    return;
  }
  hintCell = completion[game.path.length];
  game.hints += 1;
  saveGame();
  message = `Try ${tileLabel(hintCell)} next. Hints do not affect completion.`;
  render();
}

function streak(): number {
  let count = 0;
  const date = new Date(`${puzzle.date}T00:00:00Z`);
  if (!game.solved) date.setUTCDate(date.getUTCDate() - 1);
  for (let i = 0; i < 365; i++) {
    const key = date.toISOString().slice(0, 10);
    try { if (!JSON.parse(localStorage.getItem(storageKey(key)) || 'null')?.solved) break; }
    catch { break; }
    count++;
    date.setUTCDate(date.getUTCDate() - 1);
  }
  return count;
}

async function share(): Promise<void> {
  const text = `Threadline · Day ${puzzle.dayNumber}\n${game.solved ? 'Solved' : `${game.path.length - 1}/${TARGET_STEPS} steps`} ${game.hints ? `· ${game.hints} hint${game.hints === 1 ? '' : 's'}` : '· no hints'}\n${location.href.split('?')[0]}`;
  try {
    if (navigator.share) await navigator.share({ title: 'Threadline', text });
    else { await navigator.clipboard.writeText(text); setMessage('Result copied to clipboard.'); }
  } catch (error) {
    if ((error as Error).name !== 'AbortError') setMessage('Sharing is unavailable in this browser.');
  }
}

function pathLine(): string {
  if (game.path.length < 2) return '';
  const points = game.path.map((cell) => `${(cell % SIZE + 0.5) * 100 / SIZE},${(Math.floor(cell / SIZE) + 0.5) * 100 / SIZE}`).join(' ');
  return `<svg class="route-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${points}" /></svg>`;
}

function render(): void {
  const steps = game.path.length - 1;
  const expected = nextSignal(game.path, puzzle.signals);
  const cells = Array.from({ length: SIZE * SIZE }, (_, cell) => {
    const signal = puzzle.signals.indexOf(cell) + 1;
    const kind = cell === START ? 'start' : cell === FINISH ? 'finish' : signal ? 'signal' : puzzle.blocked.includes(cell) ? 'blocked' : '';
    const visited = game.path.includes(cell);
    const label = cell === START ? 'S' : cell === FINISH ? 'F' : signal || '';
    return `<button class="cell ${kind} ${visited ? 'visited' : ''} ${hintCell === cell ? 'hinted' : ''}" data-cell="${cell}" aria-label="${tileLabel(cell)}${visited ? ', on route' : ''}" ${game.solved ? 'disabled' : ''}><span>${label}</span></button>`;
  }).join('');

  app.innerHTML = `
    <main class="shell">
      <header class="header">
        <div class="brand"><h1>Threadline</h1><span class="brand-rule"></span><p>One path. Four signals. A new puzzle each day.</p></div>
        <div class="date-block"><span><span class="date-full">${formatDate(puzzle.date)}</span><span class="date-short">${new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(`${puzzle.date}T12:00:00Z`))}</span> <small>UTC</small></span><strong>Day ${puzzle.dayNumber}</strong></div>
      </header>
      <div class="game-layout">
        <aside class="instructions" aria-label="How to play">
          <h2>Find your way.</h2>
          <ol class="rules"><li><span>Connect Start to Finish.</span></li><li><span>Visit signals <strong>1 → 4</strong> in order.</span></li><li><span>Use exactly <strong>18 steps</strong>.</span></li></ol>
          <div class="legend"><div><span class="legend-icon filled">S</span>Start</div><div><span class="legend-icon outlined">F</span>Finish</div><div><span class="legend-icon outlined">1</span>Signal</div><div><span class="legend-icon blocked-icon"></span>Blocked square</div></div>
        </aside>
        <section class="board-area" aria-label="Today's puzzle">
          <div class="board-heading"><span>Today’s puzzle</span><span>Tap an adjacent square</span></div>
          <div class="board-frame"><div class="column-labels">${Array.from({ length: SIZE }, (_, i) => `<span>${String.fromCharCode(65 + i)}</span>`).join('')}</div><div class="board-row"><div class="row-labels">${Array.from({ length: SIZE }, (_, i) => `<span>${i + 1}</span>`).join('')}</div><div class="board">${cells}${pathLine()}</div></div></div>
          <p class="game-message" id="game-message" role="status" aria-live="polite">${message}</p>
        </section>
        <aside class="status-panel" aria-label="Route status">
          <h2>Today’s route</h2>
          <div class="step-stat"><span>Steps taken</span><strong>${String(steps).padStart(2, '0')} <em>/</em> ${TARGET_STEPS}</strong></div>
          <div class="signal-stat"><span>${game.solved ? 'Route status' : 'Next signal'}</span><strong>${game.solved ? 'Complete' : expected <= SIGNAL_COUNT ? expected : 'Finish'}</strong></div>
          <div class="actions"><button id="undo" ${game.solved || steps === 0 ? 'disabled' : ''}><span aria-hidden="true">↶</span> Undo</button><button id="reset" ${game.solved || steps === 0 ? 'disabled' : ''}><span aria-hidden="true">⟳</span> Reset</button></div>
          <button class="hint-button" id="hint" ${game.solved ? 'disabled' : ''}><span class="hint-mark">?</span><span>Need a nudge? <strong>Show next step</strong></span></button>
          ${game.solved ? '<p class="solved-note">Come back tomorrow for a new route.</p>' : ''}
        </aside>
      </div>
      <footer class="footer"><div class="keyboard-note"><span class="keyboard-symbol">⌨</span><span>Arrow keys to move <i>·</i> Z to undo <i>·</i> H for a hint</span></div><div class="footer-actions"><span class="streak">${streak()} day streak</span><button id="help">How to play</button><button id="share">Share <span aria-hidden="true">↗</span></button></div></footer>
      ${showHelp ? `<div class="modal-backdrop" id="modal-backdrop"><section class="modal" role="dialog" aria-modal="true" aria-labelledby="help-title"><button class="close" id="close-help" aria-label="Close instructions">×</button><h2 id="help-title">How to play Threadline</h2><p>Draw one continuous route from S to F. Move one square at a time, up, down, left, or right. Visit numbered signals in order and reach F on your eighteenth step.</p><p>Blocked squares are off limits, and your route cannot cross itself. Tap the previous square or press Z to undo. Every player gets the same new puzzle at 00:00 UTC.</p><button class="modal-primary" id="start-playing">Start playing</button></section></div>` : ''}
    </main>`;

  app.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((button) => button.addEventListener('click', () => selectCell(Number(button.dataset.cell))));
  app.querySelector('#undo')?.addEventListener('click', undo);
  app.querySelector('#reset')?.addEventListener('click', reset);
  app.querySelector('#hint')?.addEventListener('click', hint);
  app.querySelector('#share')?.addEventListener('click', share);
  app.querySelector('#help')?.addEventListener('click', () => { showHelp = true; render(); app.querySelector<HTMLButtonElement>('#close-help')?.focus(); });
  app.querySelector('#close-help')?.addEventListener('click', () => { showHelp = false; render(); });
  app.querySelector('#start-playing')?.addEventListener('click', () => { showHelp = false; render(); });
  app.querySelector('#modal-backdrop')?.addEventListener('click', (event) => { if (event.target === event.currentTarget) { showHelp = false; render(); } });
}

document.addEventListener('keydown', (event) => {
  if (showHelp) { if (event.key === 'Escape') { showHelp = false; render(); } return; }
  if (event.altKey || event.ctrlKey || event.metaKey || event.target instanceof HTMLInputElement) return;
  const current = game.path[game.path.length - 1];
  const moves: Record<string, number> = { ArrowUp: -SIZE, ArrowDown: SIZE, ArrowLeft: -1, ArrowRight: 1 };
  if (event.key in moves) {
    event.preventDefault();
    const next = current + moves[event.key];
    if (neighbors(current).includes(next)) selectCell(next);
  } else if (event.key.toLowerCase() === 'z') { event.preventDefault(); undo(); }
  else if (event.key.toLowerCase() === 'h') { event.preventDefault(); hint(); }
});

setInterval(() => {
  const today = dateKey();
  if (today !== puzzle.date) { puzzle = makePuzzle(today); game = loadGame(); hintCell = null; message = 'A new daily route is ready.'; render(); }
}, 30_000);

render();
