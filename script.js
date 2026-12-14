console.log("ChessMate AI: start script.js");

const game = typeof Chess !== "undefined" ? new Chess() : null;
const boardEl = document.getElementById("board");
const ranksEl = document.getElementById("ranks");
const filesEl = document.getElementById("files");
const statusEl = document.getElementById("status");
const evalEl = document.getElementById("evaluation");
const bestMoveEl = document.getElementById("bestMove");
const messageEl = document.getElementById("message");
const depthEl = document.getElementById("depth");

const symbols = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
};

let selectedSquare = null;
let possibleMoves = [];
let flipped = false;
let stockfish = null;
let isEngineReady = false;

async function initStockfish() {
  const timeoutId = setTimeout(() => {
    if (!isEngineReady) {
      statusEl.textContent = "BRAK AI";
      messageEl.textContent = "Stockfish nie odpowiedział w 5 s. Plansza i PGN działają bez silnika.";
    }
  }, 5000);

  try {
    const response = await fetch("https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const scriptText = await response.text();
    const blob = new Blob([scriptText], { type: "application/javascript" });
    stockfish = new Worker(URL.createObjectURL(blob));

    stockfish.onerror = (err) => {
      clearTimeout(timeoutId);
      statusEl.textContent = "BŁĄD AI";
      messageEl.textContent = "Błąd Web Workera Stockfisha: " + (err.message || "sprawdź konsolę.");
    };

    stockfish.onmessage = (event) => {
      const line = typeof event.data === "string" ? event.data : "";
      if (line === "uciok") {
        clearTimeout(timeoutId);
        isEngineReady = true;
        statusEl.textContent = "AI GOTOWE";
        statusEl.style.borderColor = "#4caf50";
        statusEl.style.color = "#81c784";
        messageEl.textContent = "Silnik Stockfish gotowy. Kliknij figurę, wklej PGN lub wciśnij Analizuj pozycję AI.";
      }
      if (line.includes("score cp") || line.includes("score mate")) {
        const depthMatch = line.match(/depth (\d+)/);
        if (depthMatch) depthEl.textContent = `GŁĘBOKOŚĆ: ${depthMatch[1]}`;
        const turnMultiplier = game && game.turn() === "w" ? 1 : -1;
        if (line.includes("score mate")) {
          const mateMatch = line.match(/score mate (-?\d+)/);
          if (mateMatch) {
            const mateIn = parseInt(mateMatch[1], 10) * turnMultiplier;
            evalEl.textContent = `M${Math.abs(mateIn)}`;
          }
        } else {
          const cpMatch = line.match(/score cp (-?\d+)/);
          if (cpMatch) {
            const score = (parseInt(cpMatch[1], 10) / 100) * turnMultiplier;
            evalEl.textContent = (score > 0 ? "+" : "") + score.toFixed(2);
          }
        }
      }
      if (line.startsWith("bestmove")) {
        const best = line.split(" ")[1];
        if (best && best !== "(none)") {
          const from = best.slice(0, 2);
          const to = best.slice(2, 4);
          bestMoveEl.textContent = `${from} → ${to}`;
          messageEl.textContent = `AI sugeruje ruch z ${from} na ${to}.`;
        }
      }
    };

    stockfish.postMessage("uci");
  } catch (err) {
    clearTimeout(timeoutId);
    statusEl.textContent = "TRYB OFFLINE";
    messageEl.textContent = "Nie udało się pobrać Stockfisha (" + err.message + "). Działa sama szachownica.";
  }
}

function analyzePosition() {
  if (!game) return;
  if (!isEngineReady || !stockfish) {
    messageEl.textContent = "Silnik AI jeszcze się uruchamia lub jest niedostępny.";
    return;
  }
  if (game.game_over()) {
    messageEl.textContent = "Partia jest już zakończona.";
    return;
  }
  bestMoveEl.textContent = "Myślę...";
  messageEl.textContent = "Stockfish analizuje pozycję...";
  stockfish.postMessage("stop");
  stockfish.postMessage(`position fen ${game.fen()}`);
  stockfish.postMessage("go depth 14");
}

function render() {
  if (!game || !boardEl || !ranksEl || !filesEl) return;
  boardEl.innerHTML = "";
  ranksEl.innerHTML = "";
  filesEl.innerHTML = "";

  const boardState = game.board();
  const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const history = game.history({ verbose: true });
  const lastMove = history.length ? history[history.length - 1] : null;

  rowOrder.forEach((r) => {
    const rankLabel = document.createElement("span");
    rankLabel.textContent = 8 - r;
    ranksEl.appendChild(rankLabel);

    colOrder.forEach((c) => {
      const sqName = "abcdefgh"[c] + (8 - r);
      const piece = boardState[r][c];
      const square = document.createElement("div");
      square.className = "square " + ((r + c) % 2 === 0 ? "light" : "dark");
      if (selectedSquare === sqName) square.classList.add("selected");
      if (possibleMoves.includes(sqName)) square.classList.add("possible");
      if (lastMove && (lastMove.from === sqName || lastMove.to === sqName)) square.classList.add("last");
      if (piece) {
        square.textContent = symbols[piece.color][piece.type];
        square.classList.add(piece.color === "w" ? "white-piece" : "black-piece");
      }
      square.addEventListener("click", () => handleSquareClick(sqName));
      boardEl.appendChild(square);
    });
  });

  colOrder.forEach((c) => {
    const fileLabel = document.createElement("span");
    fileLabel.textContent = "abcdefgh"[c];
    filesEl.appendChild(fileLabel);
  });

  const turnText = document.getElementById("turn");
  if (game.in_checkmate()) turnText.textContent = "MAT! Koniec gry";
  else if (game.in_draw()) turnText.textContent = "REMIS";
  else turnText.textContent = (game.turn() === "w" ? "Ruch białych" : "Ruch czarnych") + (game.in_check() ? " (SZACH!)" : "");

  const pgnMoves = game.history();
  document.getElementById("history").textContent = pgnMoves.length
    ? pgnMoves.map((m, i) => `${i % 2 === 0 ? Math.floor(i / 2) + 1 + ". " : ""}${m}`).join(" ")
    : "Brak ruchów";
}

function handleSquareClick(sqName) {
  if (!game) return;
  if (selectedSquare) {
    const move = game.move({ from: selectedSquare, to: sqName, promotion: "q" });
    if (move) {
      selectedSquare = null;
      possibleMoves = [];
      render();
      analyzePosition();
      return;
    }
  }
  const piece = game.get(sqName);
  if (piece && piece.color === game.turn()) {
    selectedSquare = sqName;
    possibleMoves = game.moves({ square: sqName, verbose: true }).map((m) => m.to);
  } else {
    selectedSquare = null;
    possibleMoves = [];
  }
  render();
}

document.getElementById("undo").onclick = () => {
  if (!game) return;
  game.undo();
  selectedSquare = null;
  possibleMoves = [];
  render();
  analyzePosition();
};

document.getElementById("reset").onclick = () => {
  if (!game) return;
  game.reset();
  selectedSquare = null;
  possibleMoves = [];
  evalEl.textContent = "0.00";
  bestMoveEl.textContent = "—";
  depthEl.textContent = "GŁĘBOKOŚĆ: —";
  messageEl.textContent = "Rozpoczęto nową partię.";
  render();
};

document.getElementById("flip").onclick = () => {
  flipped = !flipped;
  render();
};

document.getElementById("analyze").onclick = analyzePosition;

document.getElementById("import").onclick = () => {
  if (!game) return;
  const pgnText = document.getElementById("pgn").value.trim();
  if (!pgnText) {
    messageEl.textContent = "Najpierw wklej tekst PGN w pole powyżej.";
    return;
  }
  if (game.load_pgn(pgnText)) {
    selectedSquare = null;
    possibleMoves = [];
    render();
    messageEl.textContent = "Partia wczytana! Możesz cofać ruchy przyciskiem 'Cofnij' i sprawdzać oceny AI.";
    analyzePosition();
  } else {
    messageEl.textContent = "Błąd: nieprawidłowy format PGN.";
  }
};

function startApp() {
  if (!game) {
    statusEl.textContent = "BRAK CHESS.JS";
    messageEl.textContent = "Nie załadowano biblioteki chess.js.";
    return;
  }
  render();
  initStockfish();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", startApp);
} else {
  startApp();
}
