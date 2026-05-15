const NUMS = [1, 2, 4, 5];

let solution   = [];
let userGrid   = [];
let given      = [];   // true = pre-filled or hint cell
let isHint     = [];   // true = filled by hint (for styling)
let errors     = [];
let selectedCell  = null;
let gameComplete  = false;
let startTime     = null;
let timerInterval = null;
let hintsLeft     = 3;

// ── Solver ───────────────────────────────────────────────────────────────────

function findEmpty(grid) {
    for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
            if (grid[r][c] === 0) return [r, c];
    return null;
}

function isValid(grid, row, col, num) {
    if (grid[row].includes(num)) return false;
    if (grid.some(r => r[col] === num)) return false;
    const br = Math.floor(row / 2) * 2;
    const bc = Math.floor(col / 2) * 2;
    for (let r = br; r < br + 2; r++)
        for (let c = bc; c < bc + 2; c++)
            if (grid[r][c] === num) return false;
    return true;
}

function solve(grid, randomize = false) {
    const empty = findEmpty(grid);
    if (!empty) return true;
    const [row, col] = empty;
    const nums = randomize ? [...NUMS].sort(() => Math.random() - 0.5) : [...NUMS];
    for (const num of nums) {
        if (isValid(grid, row, col, num)) {
            grid[row][col] = num;
            if (solve(grid, randomize)) return true;
            grid[row][col] = 0;
        }
    }
    return false;
}

function countSolutions(grid, limit = 2) {
    const copy = grid.map(r => [...r]);
    let count = 0;
    function _s(g) {
        const empty = findEmpty(g);
        if (!empty) { count++; return; }
        const [row, col] = empty;
        for (const num of NUMS) {
            if (isValid(g, row, col, num)) {
                g[row][col] = num;
                _s(g);
                g[row][col] = 0;
                if (count >= limit) return;
            }
        }
    }
    _s(copy);
    return count;
}

// ── Puzzle generation ─────────────────────────────────────────────────────────

function generatePuzzle() {
    const sol = Array.from({length: 4}, () => Array(4).fill(0));
    solve(sol, true);

    const puz = sol.map(r => [...r]);
    const positions = [];
    for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
            positions.push([r, c]);
    positions.sort(() => Math.random() - 0.5);

    let removed = 0;
    for (const [r, c] of positions) {
        if (removed >= 8) break;
        const backup = puz[r][c];
        puz[r][c] = 0;
        if (countSolutions(puz) === 1) {
            removed++;
        } else {
            puz[r][c] = backup;
        }
    }
    return { solution: sol, puzzle: puz };
}

// ── Game state ────────────────────────────────────────────────────────────────

function newGame() {
    gameComplete = false;
    hintsLeft    = 3;
    selectedCell = null;

    const { solution: sol, puzzle: puz } = generatePuzzle();
    solution  = sol;
    userGrid  = puz.map(r => [...r]);
    given     = puz.map(r => r.map(v => v !== 0));
    isHint    = Array.from({length: 4}, () => Array(4).fill(false));
    errors    = Array.from({length: 4}, () => Array(4).fill(false));

    document.getElementById('overlay').classList.remove('show');
    updateHintBtn();
    renderGrid();
    startTimer();
}

// ── Rendering ─────────────────────────────────────────────────────────────────

function renderGrid() {
    const gridEl = document.getElementById('grid');
    gridEl.innerHTML = '';
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.row = r;
            cell.dataset.col = c;
            cell.addEventListener('click', () => selectCell(r, c));
            gridEl.appendChild(cell);
        }
    }
    updateCellStyles();
}

function updateCellStyles() {
    const [selR, selC] = selectedCell || [-1, -1];
    const selVal = selectedCell ? userGrid[selR][selC] : 0;

    document.querySelectorAll('.cell').forEach(cell => {
        const r = +cell.dataset.row;
        const c = +cell.dataset.col;

        cell.className = 'cell';
        if (given[r][c] && !isHint[r][c]) cell.classList.add('given');
        if (isHint[r][c])                  cell.classList.add('hint');

        if (selectedCell && r === selR && c === selC) {
            cell.classList.add('selected');
        } else if (selectedCell && (
            r === selR || c === selC ||
            (Math.floor(r/2) === Math.floor(selR/2) && Math.floor(c/2) === Math.floor(selC/2))
        )) {
            cell.classList.add('highlight');
        }

        if (selVal !== 0 && userGrid[r][c] === selVal && !(r === selR && c === selC)) {
            cell.classList.add('same-num');
        }

        if (errors[r][c]) cell.classList.add('error');

        cell.textContent = userGrid[r][c] !== 0 ? userGrid[r][c] : '';
    });
}

// ── Actions ───────────────────────────────────────────────────────────────────

function selectCell(r, c) {
    if (gameComplete) return;
    selectedCell = [r, c];
    updateCellStyles();
}

function inputNumber(num) {
    if (!selectedCell || gameComplete) return;
    const [r, c] = selectedCell;
    if (given[r][c]) return;
    userGrid[r][c] = num;
    validateGrid();
    updateCellStyles();
    checkCompletion();
}

function eraseCell() {
    if (!selectedCell || gameComplete) return;
    const [r, c] = selectedCell;
    if (given[r][c]) return;
    userGrid[r][c] = 0;
    validateGrid();
    updateCellStyles();
}

function useHint() {
    if (hintsLeft <= 0 || gameComplete) return;
    const empties = [];
    for (let r = 0; r < 4; r++)
        for (let c = 0; c < 4; c++)
            if (!given[r][c] && userGrid[r][c] === 0) empties.push([r, c]);
    if (empties.length === 0) return;

    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    userGrid[r][c] = solution[r][c];
    given[r][c]   = true;
    isHint[r][c]  = true;
    hintsLeft--;
    updateHintBtn();
    validateGrid();
    selectedCell = [r, c];
    updateCellStyles();
    checkCompletion();
}

function updateHintBtn() {
    const btn = document.getElementById('hint-btn');
    btn.textContent = `ヒント (${hintsLeft})`;
    btn.disabled = hintsLeft <= 0;
}

// ── Validation ────────────────────────────────────────────────────────────────

function validateGrid() {
    errors = Array.from({length: 4}, () => Array(4).fill(false));
    for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const val = userGrid[r][c];
            if (!val) continue;
            for (let c2 = 0; c2 < 4; c2++)
                if (c2 !== c && userGrid[r][c2] === val) errors[r][c] = errors[r][c2] = true;
            for (let r2 = 0; r2 < 4; r2++)
                if (r2 !== r && userGrid[r2][c] === val) errors[r][c] = errors[r2][c] = true;
            const br = Math.floor(r/2)*2, bc = Math.floor(c/2)*2;
            for (let r2 = br; r2 < br+2; r2++)
                for (let c2 = bc; c2 < bc+2; c2++)
                    if ((r2 !== r || c2 !== c) && userGrid[r2][c2] === val)
                        errors[r][c] = errors[r2][c2] = true;
        }
    }
}

function checkCompletion() {
    const allFilled = userGrid.every(row => row.every(v => v !== 0));
    const noErrors  = errors.every(row => row.every(v => !v));
    if (!allFilled || !noErrors) return;

    gameComplete = true;
    stopTimer();
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const m = Math.floor(elapsed / 60).toString().padStart(2, '0');
    const s = (elapsed % 60).toString().padStart(2, '0');
    document.getElementById('complete-time').textContent = `クリアタイム: ${m}:${s}`;
    setTimeout(() => document.getElementById('overlay').classList.add('show'), 400);
}

// ── Timer ─────────────────────────────────────────────────────────────────────

function startTimer() {
    stopTimer();
    startTime = Date.now();
    timerInterval = setInterval(updateTimer, 1000);
    updateTimer();
}

function stopTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}

function updateTimer() {
    const e = Math.floor((Date.now() - startTime) / 1000);
    const m = Math.floor(e / 60).toString().padStart(2, '0');
    const s = (e % 60).toString().padStart(2, '0');
    document.getElementById('timer').textContent = `${m}:${s}`;
}

// ── Keyboard ──────────────────────────────────────────────────────────────────

document.addEventListener('keydown', e => {
    if (['1','2','4','5'].includes(e.key)) { inputNumber(+e.key); return; }
    if (e.key === 'Backspace' || e.key === 'Delete') { eraseCell(); return; }
    if (!selectedCell) return;
    const [r, c] = selectedCell;
    if (e.key === 'ArrowUp')    { e.preventDefault(); selectCell(Math.max(0, r-1), c); }
    if (e.key === 'ArrowDown')  { e.preventDefault(); selectCell(Math.min(3, r+1), c); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); selectCell(r, Math.max(0, c-1)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); selectCell(r, Math.min(3, c+1)); }
});

// ── Start ─────────────────────────────────────────────────────────────────────

newGame();
