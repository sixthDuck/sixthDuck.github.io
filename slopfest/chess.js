export function createChessGame(api) {
  const { THREE, world, mats, chess2dEl, titleEl, kickerEl, instructionEl, disposeWorld, setAction, setStats, updateHud,
    toast, setCamera, set2DView, addMesh } = api;
  let chessAiTimer;
  let chessAiThinking = false;

  const files = [
    ["rook", "♜"], ["knight", "♞"], ["bishop", "♝"], ["queen", "♛"],
    ["king", "♚"], ["bishop", "♝"], ["knight", "♞"], ["rook", "♜"]
  ];
  let chessBoard, chessMeshes, chessSelection, chessTargets, chessTurn, chessEnPassant, chessOver;
  const chessGlyphs = {
    white: { king: "♔", queen: "♕", rook: "♖", bishop: "♗", knight: "♘", pawn: "♙" },
    black: { king: "♚", queen: "♛", rook: "♜", bishop: "♝", knight: "♞", pawn: "♟" }
  };
  function updateChessBoard2D() {
    if (!chessBoard) return;
    const cells = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = chessBoard[r][c];
      const square = document.createElement("button");
      const name = piece ? `${piece.color} ${piece.type}` : "empty";
      square.type = "button";
      square.className = `chess-cell ${(r + c) % 2 ? "dark" : "light"}${piece ? ` ${piece.color}-piece` : ""}`;
      square.setAttribute("role", "gridcell");
      square.setAttribute("aria-label", `${String.fromCharCode(97 + c)}${8 - r}, ${name}`);
      square.textContent = piece ? chessGlyphs[piece.color][piece.type] : "";
      if (chessSelection?.r === r && chessSelection.c === c) square.classList.add("selected");
      if (chessTargets.some(move => move.r === r && move.c === c)) {
        square.classList.add(piece ? "capture-target" : "target");
      }
      square.addEventListener("click", () => handleChessClick(r, c));
      cells.push(square);
    }
    chess2dEl.replaceChildren(...cells);
  }
  function setupChess() {
    disposeWorld();
    clearTimeout(chessAiTimer);
    chessAiThinking = false;
    chessBoard = Array.from({ length: 8 }, () => Array(8).fill(null));
    chessMeshes = new Map();
    chessSelection = null;
    chessTargets = [];
    chessTurn = "white";
    chessEnPassant = null;
    chessOver = false;
    titleEl.textContent = "Checkmate & Mistletoe";
    kickerEl.textContent = "HOLIDAY CHESS";
    instructionEl.textContent = "Play White against the computer. Select a piece, then a glowing square. Pawns promote to queens.";
    setAction("NEW GAME", setupChess);
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const color = (r + c) % 2 ? mats.dark : mats.white;
        const square = addMesh(new THREE.BoxGeometry(1, .22, 1), color, { x: c - 3.5, y: 0, z: r - 3.5 });
        square.userData = { row: r, col: c, chessSquare: true };
        chessMeshes.set(`s${r},${c}`, square);
      }
    }
    addMesh(new THREE.BoxGeometry(8.35, .28, .18), mats.gold, { x: 0, y: -.12, z: -4.08 });
    addMesh(new THREE.BoxGeometry(8.35, .28, .18), mats.gold, { x: 0, y: -.12, z: 4.08 });
    addMesh(new THREE.BoxGeometry(.18, .28, 8), mats.gold, { x: -4.08, y: -.12, z: 0 });
    addMesh(new THREE.BoxGeometry(.18, .28, 8), mats.gold, { x: 4.08, y: -.12, z: 0 });
    for (let c = 0; c < 8; c++) {
      chessBoard[0][c] = { type: files[c][0], color: "black", moved: false };
      chessBoard[1][c] = { type: "pawn", color: "black", moved: false };
      chessBoard[6][c] = { type: "pawn", color: "white", moved: false };
      chessBoard[7][c] = { type: files[c][0], color: "white", moved: false };
    }
    renderChessPieces();
    setCamera({ x: 0, y: 9.7, z: 10.8 }, { x: 0, y: .1, z: 0 });
    updateChessStatus();
    set2DView(true);
  }
  function renderChessPieces() {
    for (const key of [...chessMeshes.keys()]) if (key.startsWith("p")) {
      const mesh = chessMeshes.get(key);
      mesh.parent?.remove(mesh);
      chessMeshes.delete(key);
    }
    const pieceColors = { white: mats.gold, black: mats.dark };
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = chessBoard[r][c];
      if (!piece) continue;
      const group = new THREE.Group();
      group.position.set(c - 3.5, .15, r - 3.5);
      group.userData = { row: r, col: c, chessPiece: true };
      world.add(group);
      const mat = pieceColors[piece.color];
      addMesh(new THREE.CylinderGeometry(.28, .36, .18, 12), mat, { x: 0, y: .08, z: 0 }, group);
      addMesh(new THREE.CylinderGeometry(.13, .22, .45, 10), mat, { x: 0, y: .38, z: 0 }, group);
      if (piece.type === "pawn") {
        addMesh(new THREE.SphereGeometry(.19, 12, 10), mat, { x: 0, y: .72, z: 0 }, group);
      } else if (piece.type === "rook") {
        addMesh(new THREE.CylinderGeometry(.25, .22, .24, 8), mat, { x: 0, y: .72, z: 0 }, group);
        addMesh(new THREE.CylinderGeometry(.27, .27, .11, 8), mats.red, { x: 0, y: .87, z: 0 }, group);
      } else if (piece.type === "knight") {
        const horse = addMesh(new THREE.ConeGeometry(.26, .62, 5), mat, { x: 0, y: .82, z: -.06 }, group);
        horse.rotation.x = -.3;
      } else if (piece.type === "bishop") {
        addMesh(new THREE.SphereGeometry(.24, 10, 10), mat, { x: 0, y: .72, z: 0 }, group);
        addMesh(new THREE.ConeGeometry(.12, .28, 7), mats.red, { x: 0, y: .99, z: 0 }, group);
      } else {
        addMesh(new THREE.SphereGeometry(.24, 10, 10), mat, { x: 0, y: .77, z: 0 }, group);
        addMesh(new THREE.CylinderGeometry(.07, .07, .32, 6), mats.red, { x: 0, y: 1.08, z: 0 }, group);
        addMesh(new THREE.CylinderGeometry(.2, .2, .06, 8), mats.red, { x: 0, y: 1.08, z: 0 }, group);
      }
      chessMeshes.set(`p${r},${c}`, group);
    }
    updateChessHighlights();
  }
  function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function pseudoMoves(board, r, c, ep = chessEnPassant) {
    const p = board[r][c];
    if (!p) return [];
    const moves = [];
    const add = (rr, cc, extra = {}) => {
      if (inside(rr, cc) && (!board[rr][cc] || board[rr][cc].color !== p.color)) moves.push({ r: rr, c: cc, ...extra });
    };
    const dirs = p.color === "white" ? -1 : 1;
    if (p.type === "pawn") {
      const next = r + dirs;
      if (inside(next, c) && !board[next][c]) {
        moves.push({ r: next, c });
        if (!p.moved && !board[r + 2 * dirs][c]) moves.push({ r: r + 2 * dirs, c, double: true });
      }
      for (const dc of [-1, 1]) {
        const rr = r + dirs, cc = c + dc;
        if (inside(rr, cc) && board[rr][cc] && board[rr][cc].color !== p.color) moves.push({ r: rr, c: cc });
        if (ep && ep.r === rr && ep.c === cc) moves.push({ r: rr, c: cc, ep: true });
      }
    } else if (p.type === "knight") {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) add(r + dr, c + dc);
    } else if (p.type === "king") {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
      if (!p.moved && !isInCheck(board, p.color)) {
        for (const side of [-1, 1]) {
          const rookCol = side < 0 ? 0 : 7;
          const rook = board[r][rookCol];
          const gapCols = side < 0 ? [1, 2, 3] : [5, 6];
          const transitCols = side < 0 ? [3, 2] : [5, 6];
          if (rook?.type !== "rook" || rook.color !== p.color || rook.moved || gapCols.some(cc => board[r][cc])) continue;
          if (transitCols.some(cc => isSquareAttacked(board, r, cc, p.color === "white" ? "black" : "white"))) continue;
          moves.push({ r, c: side < 0 ? 2 : 6, castle: side });
        }
      }
    } else {
      const directions = p.type === "bishop" ? [[1,1],[1,-1],[-1,1],[-1,-1]]
        : p.type === "rook" ? [[1,0],[-1,0],[0,1],[0,-1]]
        : [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
      for (const [dr, dc] of directions) {
        let rr = r + dr, cc = c + dc;
        while (inside(rr, cc)) {
          if (!board[rr][cc]) moves.push({ r: rr, c: cc });
          else {
            if (board[rr][cc].color !== p.color) moves.push({ r: rr, c: cc });
            break;
          }
          rr += dr; cc += dc;
        }
      }
    }
    return moves;
  }
  function isSquareAttacked(board, r, c, byColor) {
    for (let pr = 0; pr < 8; pr++) for (let pc = 0; pc < 8; pc++) {
      const piece = board[pr][pc];
      if (!piece || piece.color !== byColor) continue;
      const dr = r - pr;
      const dc = c - pc;
      if (piece.type === "pawn") {
        const dir = piece.color === "white" ? -1 : 1;
        if (dr === dir && Math.abs(dc) === 1) return true;
      } else if (piece.type === "king") {
        if (Math.max(Math.abs(dr), Math.abs(dc)) === 1) return true;
      } else if (piece.type === "knight") {
        if (Math.abs(dr) * Math.abs(dc) === 2) return true;
      } else {
        const diagonal = Math.abs(dr) === Math.abs(dc);
        const straight = dr === 0 || dc === 0;
        if ((piece.type === "bishop" && !diagonal) ||
            (piece.type === "rook" && !straight) ||
            (piece.type === "queen" && !diagonal && !straight) ||
            (!diagonal && !straight)) continue;
        const stepR = Math.sign(dr);
        const stepC = Math.sign(dc);
        let row = pr + stepR;
        let col = pc + stepC;
        while (row !== r || col !== c) {
          if (board[row][col]) break;
          row += stepR;
          col += stepC;
        }
        if (row === r && col === c) return true;
      }
    }
    return false;
  }
  function isInCheck(board, color) {
    let king = null;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c]?.type === "king" && board[r][c].color === color) king = { r, c };
    return king ? isSquareAttacked(board, king.r, king.c, color === "white" ? "black" : "white") : true;
  }
  function simulateMove(board, from, move) {
    const next = board.map(row => row.map(piece => piece && { ...piece }));
    const piece = next[from.r][from.c];
    next[from.r][from.c] = null;
    if (move.ep) next[from.r][move.c] = null;
    if (move.castle) {
      const rookFrom = move.castle < 0 ? 0 : 7;
      const rookTo = move.castle < 0 ? 3 : 5;
      next[from.r][rookTo] = next[from.r][rookFrom];
      next[from.r][rookFrom] = null;
      if (next[from.r][rookTo]) next[from.r][rookTo].moved = true;
    }
    next[move.r][move.c] = { ...piece, moved: true, ...(piece.type === "pawn" && (move.r === 0 || move.r === 7) ? { type: "queen" } : {}) };
    return next;
  }
  function legalMoves(board, r, c, enPassant = chessEnPassant) {
    const piece = board[r][c];
    if (!piece) return [];
    return pseudoMoves(board, r, c, enPassant).filter(move => !isInCheck(simulateMove(board, { r, c }, move), piece.color));
  }
  function allLegalChessMoves(board, color, enPassant) {
    const moves = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color !== color) continue;
      for (const move of legalMoves(board, r, c, enPassant)) moves.push({ from: { r, c }, move });
    }
    return moves;
  }
  function evaluateChessPosition(board) {
    const value = { pawn: 100, knight: 320, bishop: 335, rook: 500, queen: 900, king: 20000 };
    let score = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const sign = piece.color === "white" ? 1 : -1;
      const centerBonus = piece.type === "king" ? 0 : (3.5 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) / 2) * 5;
      score += sign * (value[piece.type] + centerBonus);
    }
    return score;
  }
  function searchChess(board, enPassant, depth, color, alpha, beta, ply = 0) {
    if (depth === 0) {
      if (isInCheck(board, color)) {
        if (!allLegalChessMoves(board, color, enPassant).length) {
          return color === "white" ? -100000 + ply : 100000 - ply;
        }
        return evaluateChessPosition(board) + (color === "white" ? -60 : 60);
      }
      return evaluateChessPosition(board);
    }
    const moves = allLegalChessMoves(board, color, enPassant);
    if (!moves.length) {
      if (!isInCheck(board, color)) return 0;
      return color === "white" ? -100000 + ply : 100000 - ply;
    }
    moves.sort((a, b) => Number(Boolean(board[b.move.r][b.move.c])) - Number(Boolean(board[a.move.r][a.move.c])));
    const maximizing = color === "white";
    let best = maximizing ? -Infinity : Infinity;
    for (const { from, move } of moves) {
      const piece = board[from.r][from.c];
      const nextBoard = simulateMove(board, from, move);
      const nextEnPassant = piece.type === "pawn" && move.double
        ? { r: (from.r + move.r) / 2, c: from.c }
        : null;
      const value = searchChess(nextBoard, nextEnPassant, depth - 1, maximizing ? "black" : "white", alpha, beta, ply + 1);
      best = maximizing ? Math.max(best, value) : Math.min(best, value);
      if (maximizing) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  function chooseComputerChessMove() {
    const moves = allLegalChessMoves(chessBoard, "black", chessEnPassant);
    let bestMove = null;
    let bestScore = Infinity;
    for (const candidate of moves) {
      const piece = chessBoard[candidate.from.r][candidate.from.c];
      const board = simulateMove(chessBoard, candidate.from, candidate.move);
      const enPassant = piece.type === "pawn" && candidate.move.double
        ? { r: (candidate.from.r + candidate.move.r) / 2, c: candidate.from.c }
        : null;
      const score = searchChess(board, enPassant, 1, "white", -Infinity, Infinity, 1);
      if (score < bestScore) {
        bestScore = score;
        bestMove = candidate;
      }
    }
    return bestMove;
  }
  function scheduleComputerChessMove() {
    if (chessAiThinking || chessOver || api.mode !== "chess" || chessTurn !== "black") return;
    chessAiThinking = true;
    chessAiTimer = setTimeout(() => {
      if (chessOver || api.mode !== "chess" || chessTurn !== "black") {
        chessAiThinking = false;
        return;
      }
      const choice = chooseComputerChessMove();
      chessAiThinking = false;
      if (choice) applyChessMove(choice.from, choice.move);
      else updateChessStatus();
    }, 180);
  }
  function applyChessMove(from, move) {
    const piece = chessBoard[from.r][from.c];
    chessBoard = simulateMove(chessBoard, from, move);
    chessEnPassant = piece.type === "pawn" && move.double ? { r: (from.r + move.r) / 2, c: from.c } : null;
    chessTurn = chessTurn === "white" ? "black" : "white";
    chessSelection = null;
    chessTargets = [];
    renderChessPieces();
    updateChessStatus();
  }
  function hasLegalMove(color) {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (chessBoard[r][c]?.color === color && legalMoves(chessBoard, r, c).length) return true;
    }
    return false;
  }
  function updateChessStatus() {
    const checked = isInCheck(chessBoard, chessTurn);
    const canMove = hasLegalMove(chessTurn);
    if (!canMove) {
      chessOver = true;
      if (checked) {
        const winner = chessTurn === "white" ? "BLACK" : "WHITE";
        setStats([["GAME", "OVER"], ["WINNER", winner, true]]);
        updateHud(`CHECKMATE  /  ${winner} WINS`);
      } else {
        setStats([["GAME", "OVER"], ["RESULT", "DRAW", true]]);
        updateHud("STALEMATE  /  IT'S A DRAW");
      }
    } else {
      const turnLabel = chessTurn === "white" ? "YOUR TURN" : "COMPUTER";
      setStats([["TURN", turnLabel, true], ["STATUS", checked ? "CHECK!" : "IN PLAY"]]);
      updateHud(chessTurn === "white"
        ? `YOUR TURN${checked ? "  /  CHECK!" : ""}`
        : `COMPUTER THINKING${checked ? "  /  CHECK!" : ""}`);
      if (chessTurn === "black") scheduleComputerChessMove();
    }
  }
  function updateChessHighlights() {
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const square = chessMeshes.get(`s${r},${c}`);
      const base = (r + c) % 2 ? mats.dark : mats.white;
      square.material = base;
      square.material.emissive?.set(0x000000);
      square.material = base;
    }
    if (chessSelection) chessMeshes.get(`s${chessSelection.r},${chessSelection.c}`).material = mats.gold;
    for (const move of chessTargets) chessMeshes.get(`s${move.r},${move.c}`).material = mats.ice;
    updateChessBoard2D();
  }
  function handleChessClick(row, col) {
    if (chessOver || chessTurn !== "white" || chessAiThinking) return;
    const piece = chessBoard[row][col];
    if (chessSelection) {
      const move = chessTargets.find(m => m.r === row && m.c === col);
      if (move) return applyChessMove(chessSelection, move);
    }
    if (piece?.color === chessTurn) {
      chessSelection = { r: row, c: col };
      chessTargets = legalMoves(chessBoard, row, col);
      updateChessHighlights();
    } else if (chessSelection) {
      chessSelection = null;
      chessTargets = [];
      updateChessHighlights();
    }
  }


  return { setup: setupChess, handleClick: handleChessClick };
}
