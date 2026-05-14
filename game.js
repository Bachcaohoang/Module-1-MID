(function () {
  'use strict';

  const COLS = 4;
  const ROWS = 3;
  const SIZE = COLS * ROWS;
  const EMPTY = 0;

  /** Trạng thái đích: 1..11, ô trống (đen) cuối */
  const SOLVED = Array.from({ length: SIZE - 1 }, (_, i) => i + 1).concat([EMPTY]);

  const TILE_CLASSES = {
    1: 'bg-green-100 text-green-600',
    2: 'bg-red-100 text-red-600',
    3: 'bg-blue-100 text-blue-600',
    4: 'bg-purple-100 text-purple-600',
    5: 'bg-yellow-100 text-yellow-600',
    6: 'bg-pink-100 text-pink-600',
    7: 'bg-indigo-100 text-indigo-600',
    8: 'bg-gray-100 text-gray-600',
    9: 'bg-emerald-100 text-emerald-600',
    10: 'bg-orange-100 text-orange-600',
    11: 'bg-lime-100 text-lime-600',
    0: 'bg-black border border-slate-800',
  };

  const STORAGE_KEY = 'slidePuzzleHistory_v1';

  const boardEl = document.getElementById('board');
  const timerEl = document.getElementById('timer');
  const btnToggle = document.getElementById('btn-toggle');
  const btnReplay = document.getElementById('btn-replay');
  const historyBody = document.getElementById('history-body');
  const historyEmpty = document.getElementById('history-empty');
  const winOverlay = document.getElementById('win-overlay');
  const winStats = document.getElementById('win-stats');
  const winClose = document.getElementById('win-close');

  let board = SOLVED.slice();
  let playing = false;
  let won = false;
  let steps = 0;
  let elapsedMs = 0;
  let timerId = null;
  let lastTick = 0;

  function formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function findEmptyIndex() {
    return board.indexOf(EMPTY);
  }

  function canMove(from, dr, dc) {
    const r = Math.floor(from / COLS);
    const c = from % COLS;
    const nr = r + dr;
    const nc = c + dc;
    if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) return -1;
    return nr * COLS + nc;
  }

  /** Hướng: ô đen di chuyển theo phím → đổi chỗ với ô kề theo hướng đó */
  function tryMove(delta) {
    if (!playing || won) return false;
    const ei = findEmptyIndex();
    let dr = 0;
    let dc = 0;
    if (delta === 'up') {
      dr = -1;
      dc = 0;
    } else if (delta === 'down') {
      dr = 1;
      dc = 0;
    } else if (delta === 'left') {
      dr = 0;
      dc = -1;
    } else if (delta === 'right') {
      dr = 0;
      dc = 1;
    } else return false;

    const ni = canMove(ei, dr, dc);
    if (ni < 0) return false;
    const t = board[ni];
    board[ni] = EMPTY;
    board[ei] = t;
    steps += 1;
    renderBoard();
    if (isSolved()) {
      handleWin();
    }
    return true;
  }

  function isSolved() {
    for (let i = 0; i < SIZE; i++) {
      if (board[i] !== SOLVED[i]) return false;
    }
    return true;
  }

  function shuffleMany(times) {
    let guard = 0;
    do {
      board = SOLVED.slice();
      const dirs = ['up', 'down', 'left', 'right'];
      for (let n = 0; n < times; n++) {
        const ei = findEmptyIndex();
        const opts = [];
        for (const d of dirs) {
          let dr = 0;
          let dc = 0;
          if (d === 'up') dr = -1;
          else if (d === 'down') dr = 1;
          else if (d === 'left') dc = -1;
          else dc = 1;
          const ni = canMove(ei, dr, dc);
          if (ni >= 0) opts.push({ ni });
        }
        if (opts.length === 0) continue;
        const pick = opts[Math.floor(Math.random() * opts.length)];
        const t = board[pick.ni];
        board[pick.ni] = EMPTY;
        board[ei] = t;
      }
      guard += 1;
    } while (isSolved() && guard < 10);
  }

  function renderBoard() {
    boardEl.innerHTML = '';
    for (let i = 0; i < SIZE; i++) {
      const v = board[i];
      const cell = document.createElement('div');
      cell.className =
        'flex aspect-square min-h-[3.5rem] items-center justify-center rounded-lg text-xl font-bold shadow-sm sm:min-h-[4.5rem] sm:text-2xl ' +
        (TILE_CLASSES[v] || 'bg-slate-200');
      cell.setAttribute('role', 'gridcell');
      if (v === EMPTY) {
        cell.textContent = '';
        cell.setAttribute('aria-label', 'Ô trống');
      } else {
        cell.textContent = String(v);
        cell.setAttribute('aria-label', 'Ô ' + v);
      }
      boardEl.appendChild(cell);
    }
  }

  function stopTimer() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  /** Cộng nốt thời gian từ lần tick trước (khi dừng đồng hồ / thắng). */
  function flushElapsed() {
    if (timerId === null) return;
    const now = Date.now();
    elapsedMs += now - lastTick;
    lastTick = now;
    timerEl.textContent = formatTime(elapsedMs);
  }

  function tick() {
    const now = Date.now();
    elapsedMs += now - lastTick;
    lastTick = now;
    timerEl.textContent = formatTime(elapsedMs);
  }

  function startTimer() {
    stopTimer();
    lastTick = Date.now();
    timerId = setInterval(tick, 250);
    timerEl.textContent = formatTime(elapsedMs);
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveHistory(rows) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  }

  function renderHistory() {
    const rows = loadHistory();
    historyBody.querySelectorAll('tr[data-row]').forEach((n) => n.remove());
    if (rows.length === 0) {
      historyEmpty.hidden = false;
      return;
    }
    historyEmpty.hidden = true;
    rows.forEach((r, idx) => {
      const tr = document.createElement('tr');
      tr.dataset.row = '1';
      tr.className = 'hover:bg-slate-50';
      tr.innerHTML =
        '<td class="px-4 py-2.5 font-medium">' +
        (idx + 1) +
        '</td>' +
        '<td class="px-4 py-2.5">' +
        r.steps +
        '</td>' +
        '<td class="px-4 py-2.5 font-mono tabular-nums">' +
        formatTime(r.timeMs) +
        '</td>';
      historyBody.appendChild(tr);
    });
  }

  function appendHistoryRow(stepsCount, timeMs) {
    const rows = loadHistory();
    rows.unshift({ steps: stepsCount, timeMs });
    saveHistory(rows);
    renderHistory();
  }

  function handleWin() {
    won = true;
    playing = false;
    flushElapsed();
    stopTimer();
    btnToggle.textContent = 'Bắt đầu';
    btnReplay.hidden = false;
    winStats.textContent = formatTime(elapsedMs) + ', ' + steps + ' bước';
    winOverlay.classList.remove('hidden');
    winOverlay.classList.add('flex');
    winOverlay.setAttribute('aria-hidden', 'false');
    appendHistoryRow(steps, elapsedMs);
  }

  function startGame() {
    winOverlay.classList.add('hidden');
    winOverlay.classList.remove('flex');
    winOverlay.setAttribute('aria-hidden', 'true');
    shuffleMany(100);
    steps = 0;
    elapsedMs = 0;
    won = false;
    playing = true;
    renderBoard();
    timerEl.textContent = '00:00';
    startTimer();
    btnToggle.textContent = 'Kết thúc';
    btnReplay.hidden = true;
  }

  function endGame() {
    flushElapsed();
    playing = false;
    stopTimer();
    btnToggle.textContent = 'Bắt đầu';
  }

  function onKeyDown(e) {
    if (!playing || won) return;
    const k = e.key;
    let d = null;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') d = 'up';
    else if (k === 'ArrowDown' || k === 's' || k === 'S') d = 'down';
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') d = 'left';
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') d = 'right';
    if (d) {
      e.preventDefault();
      tryMove(d);
    }
  }

  btnToggle.addEventListener('click', () => {
    if (playing) {
      endGame();
      return;
    }
    startGame();
  });

  btnReplay.addEventListener('click', () => {
    winOverlay.classList.add('hidden');
    winOverlay.classList.remove('flex');
    winOverlay.setAttribute('aria-hidden', 'true');
    startGame();
  });

  winClose.addEventListener('click', () => {
    winOverlay.classList.add('hidden');
    winOverlay.classList.remove('flex');
    winOverlay.setAttribute('aria-hidden', 'true');
  });

  window.addEventListener('keydown', onKeyDown);

  renderBoard();
  renderHistory();
})();
