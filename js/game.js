(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $("board");
  var frameEl = $("frame");

  var HINTS = [
    "Drag a block to the gate of the same colour to pop it!",
    "Some blocks are in the way. Clear a path first.",
    "Blocks can only leave through a gate they fit inside.",
    "Think about the order you pop them in.",
    "Big board, lots of blocks. Stuck? Tap Hint.",
    "Tight squeeze. Make space before you pop.",
    "The grand finale. Pop them all!",
  ];
  var LEVEL_COLORS = ["red", "blue", "green", "yellow", "purple", "orange"];

  var state = {
    index: 0,
    board: null,
    pieces: [],
    history: [],
    moves: 0,
    hints: 0,
    cell: 56,
    pad: 18,
    won: false,
  };

  // ---------- progress (best-effort; game works without it) ----------
  function loadDone() {
    try { return JSON.parse(localStorage.getItem("bubble-done") || "[]"); } catch (e) { return []; }
  }
  function markDone(i) {
    var done = loadDone();
    if (done.indexOf(i) === -1) done.push(i);
    try { localStorage.setItem("bubble-done", JSON.stringify(done)); } catch (e) { /* ignore */ }
  }

  // ---------- level setup ----------
  function startLevel(i) {
    state.index = i;
    state.board = Rules.parseLevel(LEVELS[i]);
    state.pieces = state.board.pieces.map(function (p) {
      return { id: p.id, color: p.color, cells: p.cells, x: p.x, y: p.y, gone: false };
    });
    state.history = [];
    state.moves = 0;
    state.hints = 0;
    state.won = false;
    clearHint();
    $("level-label").textContent = "Lv " + (i + 1);
    $("level-name").textContent = LEVELS[i].name;
    $("hint").textContent = HINTS[i] || "";
    layout();
    render();
    updateHud();
  }

  // Fit the board to the screen.
  function layout() {
    var b = state.board;
    var stage = $("stage").getBoundingClientRect();
    var availW = Math.min(window.innerWidth, 520) - 32;
    var availH = stage.height - 8;
    // board + 2 * pad, where pad ≈ 0.34 cell
    var cell = Math.floor(Math.min(availW / (b.w + 0.68), availH / (b.h + 0.68)));
    cell = Math.max(30, Math.min(cell, 76));
    state.cell = cell;
    state.pad = Math.round(cell * 0.34);
    document.documentElement.style.setProperty("--cell", cell + "px");
    document.documentElement.style.setProperty("--pad", state.pad + "px");
    boardEl.style.width = b.w * cell + "px";
    boardEl.style.height = b.h * cell + "px";
  }

  // ---------- rendering ----------
  function render() {
    var b = state.board, C = state.cell, P = state.pad;
    boardEl.innerHTML = "";
    frameEl.querySelectorAll(".gate").forEach(function (g) { g.remove(); });

    b.gates.forEach(function (g, gi) {
      var el = document.createElement("div");
      el.className = "gate " + g.side + " " + g.color;
      el.dataset.gate = gi;
      var inset = 4, thick = Math.round(P * 0.62), off = Math.round((P - thick) / 2);
      if (g.side === "top" || g.side === "bottom") {
        el.style.left = P + g.start * C + inset + "px";
        el.style.width = g.len * C - inset * 2 + "px";
        el.style.height = thick + "px";
        el.style[g.side] = off + "px";
      } else {
        el.style.top = P + g.start * C + inset + "px";
        el.style.height = g.len * C - inset * 2 + "px";
        el.style.width = thick + "px";
        el.style[g.side] = off + "px";
      }
      frameEl.appendChild(el);
    });

    state.pieces.forEach(function (p, i) {
      if (p.gone) return;
      var el = buildShape(p, "piece");
      el.dataset.index = i;
      place(el, p);
      el.addEventListener("pointerdown", onDown);
      boardEl.appendChild(el);
    });
  }

  // A block's shape: one rounded cell per square, corners rounded only where exposed.
  function buildShape(p, cls) {
    var C = state.cell;
    var el = document.createElement("div");
    el.className = cls + " " + p.color;
    var has = {};
      p.cells.forEach(function (c) { has[c[0] + "," + c[1]] = true; });
      var r = Math.round(C * 0.28) + "px";
      p.cells.forEach(function (c) {
        var cell = document.createElement("div");
        cell.className = "cell";
        cell.style.left = c[0] * C + "px";
        cell.style.top = c[1] * C + "px";
        var up = has[c[0] + "," + (c[1] - 1)], dn = has[c[0] + "," + (c[1] + 1)];
        var lf = has[(c[0] - 1) + "," + c[1]], rt = has[(c[0] + 1) + "," + c[1]];
        cell.style.borderRadius = [
          !up && !lf ? r : "0", !up && !rt ? r : "0",
          !dn && !rt ? r : "0", !dn && !lf ? r : "0",
        ].join(" ");
        el.appendChild(cell);
      });
    return el;
  }

  function place(el, p) {
    el.style.transform = "translate(" + p.x * state.cell + "px," + p.y * state.cell + "px)";
  }
  function pieceEl(i) { return boardEl.querySelector('.piece[data-index="' + i + '"]'); }

  function updateHud() {
    $("moves").textContent = state.moves;
    $("moves-word").textContent = state.moves === 1 ? "move" : "moves";
    $("btn-undo").disabled = state.history.length === 0 || state.won;
    $("btn-hint").disabled = state.won;
  }

  // ---------- dragging ----------
  var drag = null;

  function onDown(e) {
    if (state.won || drag) return;
    var i = +e.currentTarget.dataset.index;
    var p = state.pieces[i];
    e.preventDefault();
    clearHint();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.classList.add("dragging");
    drag = {
      i: i,
      el: e.currentTarget,
      pointer: e.pointerId,
      sx: e.clientX, sy: e.clientY,
      px: p.x, py: p.y,
      snapshot: snapshot(),
      changed: false,
    };
    e.currentTarget.addEventListener("pointermove", onMove);
    e.currentTarget.addEventListener("pointerup", onUp);
    e.currentTarget.addEventListener("pointercancel", onUp);
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    var C = state.cell;
    var tx = drag.px + Math.round((e.clientX - drag.sx) / C);
    var ty = drag.py + Math.round((e.clientY - drag.sy) / C);
    stepToward(tx, ty);
  }

  // Move the dragged piece one cell at a time toward (tx, ty), sliding around
  // obstacles where it can, and popping it out if it is pulled through a gate.
  function stepToward(tx, ty) {
    var i = drag.i, p = state.pieces[i], b = state.board;
    for (var guard = 0; guard < 40; guard++) {
      var ddx = tx - p.x, ddy = ty - p.y;
      if (ddx === 0 && ddy === 0) return;
      var options = [];
      var hx = ddx > 0 ? "right" : ddx < 0 ? "left" : null;
      var vy = ddy > 0 ? "down" : ddy < 0 ? "up" : null;
      if (Math.abs(ddx) >= Math.abs(ddy)) { if (hx) options.push(hx); if (vy) options.push(vy); }
      else { if (vy) options.push(vy); if (hx) options.push(hx); }

      var occ = Rules.occupancy(b, state.pieces);
      var moved = false;
      for (var k = 0; k < options.length; k++) {
        var dir = options[k];
        if (Rules.canStep(b, state.pieces, occ, i, dir)) {
          p.x += Rules.DIRS[dir].dx;
          p.y += Rules.DIRS[dir].dy;
          drag.changed = true;
          place(drag.el, p);
          moved = true;
          break;
        }
        var gate = Rules.exitGate(b, state.pieces, occ, i, dir);
        if (gate) {
          exitPiece(i, dir, gate);
          return;
        }
      }
      if (!moved) return;
    }
  }

  function onUp(e) {
    if (!drag || e.pointerId !== drag.pointer) return;
    var el = drag.el;
    el.classList.remove("dragging");
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    if (drag.changed) commit(drag.snapshot);
    drag = null;
  }

  function commit(snap) {
    state.history.push(snap);
    state.moves++;
    updateHud();
  }

  function snapshot() {
    return state.pieces.map(function (p) { return { x: p.x, y: p.y, gone: p.gone }; });
  }

  // ---------- popping a piece out ----------
  function exitPiece(i, dir, gate) {
    var p = state.pieces[i], C = state.cell, el = drag.el, d = Rules.DIRS[dir];
    var snap = drag.snapshot;
    el.removeEventListener("pointermove", onMove);
    el.removeEventListener("pointerup", onUp);
    el.removeEventListener("pointercancel", onUp);
    try { el.releasePointerCapture(drag.pointer); } catch (err) { /* ignore */ }
    drag = null;

    p.gone = true;
    commit(snap);

    var span = 0;
    p.cells.forEach(function (c) { span = Math.max(span, d.dx ? c[0] + 1 : c[1] + 1); });
    var dist = (span + 0.5) * C;
    el.classList.remove("dragging");
    el.classList.add("exiting");
    el.style.transform = "translate(" + (p.x * C + d.dx * dist) + "px," + (p.y * C + d.dy * dist) + "px)";

    var gateEl = frameEl.querySelector('.gate[data-gate="' + state.board.gates.indexOf(gate) + '"]');
    if (gateEl) {
      gateEl.classList.remove("flash");
      void gateEl.offsetWidth;
      gateEl.classList.add("flash");
      burst(gateEl, p.color);
    }
    buzz(20);

    setTimeout(function () {
      el.remove();
      if (state.pieces.every(function (q) { return q.gone; })) win();
    }, 330);
  }

  function burst(gateEl, color) {
    var fr = frameEl.getBoundingClientRect();
    var gr = gateEl.getBoundingClientRect();
    var cx = gr.left - fr.left + gr.width / 2;
    var cy = gr.top - fr.top + gr.height / 2;
    for (var n = 0; n < 14; n++) {
      var s = 6 + Math.random() * 16;
      var a = Math.random() * Math.PI * 2;
      var dist = 30 + Math.random() * state.cell * 1.4;
      var b = document.createElement("div");
      b.className = "pop " + color;
      b.style.width = b.style.height = s + "px";
      b.style.left = cx - s / 2 + (Math.random() - 0.5) * gr.width * 0.8 + "px";
      b.style.top = cy - s / 2 + (Math.random() - 0.5) * gr.height * 0.8 + "px";
      b.style.setProperty("--tx", Math.cos(a) * dist + "px");
      b.style.setProperty("--ty", Math.sin(a) * dist + "px");
      frameEl.appendChild(b);
      setTimeout(b.remove.bind(b), 700);
    }
  }

  function buzz(ms) {
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* ignore */ }
  }

  // ---------- undo / restart ----------
  function undo() {
    if (!state.history.length || state.won || drag) return;
    clearHint();
    var snap = state.history.pop();
    state.pieces.forEach(function (p, i) { p.x = snap[i].x; p.y = snap[i].y; p.gone = snap[i].gone; });
    state.moves = Math.max(0, state.moves - 1);
    render();
    updateHud();
  }

  // ---------- hints ----------
  // Works out the next drag from the current position and shows it:
  // the block pulses, an outline marks where to slide it, and an arrow
  // points out through the gate when it is ready to pop.
  var hintTimer = null;

  function clearHint() {
    clearTimeout(hintTimer);
    boardEl.querySelectorAll(".hint-ghost, .hint-arrow").forEach(function (n) { n.remove(); });
    boardEl.querySelectorAll(".hinted").forEach(function (n) { n.classList.remove("hinted"); });
    frameEl.querySelectorAll(".gate.hint-gate").forEach(function (n) { n.classList.remove("hint-gate"); });
    if (state.board) $("hint").textContent = HINTS[state.index] || "";
  }

  function showHint() {
    if (state.won || drag || !state.board) return;
    clearHint();
    $("hint").textContent = "Thinking…";
    // let the text paint before the solver runs
    hintTimer = setTimeout(function () {
      var path = Rules.solve(state.board, state.pieces, 400000);
      if (!path || !path.length) {
        $("hint").textContent = "No hint found. Try Restart.";
        return;
      }
      var m = path[0];
      var p = state.pieces[m.i];
      var C = state.cell;
      state.hints++;
      var el = pieceEl(m.i);
      if (el) el.classList.add("hinted");

      var moveFirst = m.x !== p.x || m.y !== p.y;
      if (moveFirst) {
        var ghost = buildShape(p, "hint-ghost");
        ghost.style.transform = "translate(" + m.x * C + "px," + m.y * C + "px)";
        boardEl.appendChild(ghost);
      }
      var name = p.color.charAt(0).toUpperCase() + p.color.slice(1);
      if (m.exit) {
        var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        p.cells.forEach(function (c) {
          minX = Math.min(minX, c[0]); maxX = Math.max(maxX, c[0]);
          minY = Math.min(minY, c[1]); maxY = Math.max(maxY, c[1]);
        });
        var arrow = document.createElement("div");
        arrow.className = "hint-arrow " + m.exit;
        arrow.textContent = "➜";
        arrow.style.left = (m.x + (minX + maxX + 1) / 2) * C + "px";
        arrow.style.top = (m.y + (minY + maxY + 1) / 2) * C + "px";
        boardEl.appendChild(arrow);
        var side = Rules.DIRS[m.exit].side;
        state.board.gates.forEach(function (g, gi) {
          if (g.side === side && g.color === p.color) {
            var gEl = frameEl.querySelector('.gate[data-gate="' + gi + '"]');
            if (gEl) gEl.classList.add("hint-gate");
          }
        });
        $("hint").textContent = moveFirst
          ? name + " block: slide to the outline, then out its gate."
          : "Pop the " + p.color + " block out through its gate!";
      } else {
        $("hint").textContent = "Slide the " + p.color + " block to the outline.";
      }
    }, 30);
  }

  // ---------- win / menus ----------
  function win() {
    state.won = true;
    markDone(state.index);
    updateHud();
    var last = state.index === LEVELS.length - 1;
    $("win-title").textContent = last ? "All clear!" : "Level clear!";
    $("win-text").textContent = last
      ? "You popped every level in Bubble. Nice work!"
      : "Popped in " + state.moves + " move" + (state.moves === 1 ? "" : "s") +
        (state.hints ? " with " + state.hints + " hint" + (state.hints === 1 ? "" : "s") : "") + ".";
    $("btn-next").textContent = last ? "Play again" : "Next level";
    setTimeout(function () { $("win").classList.add("show"); }, 250);
  }

  function showMenu() {
    var grid = $("level-grid");
    var done = loadDone();
    grid.innerHTML = "";
    LEVELS.forEach(function (lvl, i) {
      var btn = document.createElement("button");
      btn.className = "level-btn " + LEVEL_COLORS[i % LEVEL_COLORS.length] + (done.indexOf(i) !== -1 ? " done" : "");
      btn.textContent = i + 1;
      btn.setAttribute("aria-label", "Level " + (i + 1) + ": " + lvl.name);
      btn.addEventListener("click", function () {
        $("menu").classList.remove("show");
        startLevel(i);
      });
      grid.appendChild(btn);
    });
    $("menu").classList.add("show");
  }

  $("btn-undo").addEventListener("click", undo);
  $("btn-hint").addEventListener("click", showHint);
  $("btn-restart").addEventListener("click", function () { if (!drag) startLevel(state.index); });
  $("btn-levels").addEventListener("click", showMenu);
  $("btn-win-menu").addEventListener("click", function () { $("win").classList.remove("show"); showMenu(); });
  $("btn-next").addEventListener("click", function () {
    $("win").classList.remove("show");
    startLevel(state.index === LEVELS.length - 1 ? 0 : state.index + 1);
  });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (drag) return;
      layout();
      render();
    }, 120);
  });

  // Close the menu by tapping the backdrop (only once a level is loaded).
  $("menu").addEventListener("click", function (e) {
    if (e.target === $("menu") && state.board) $("menu").classList.remove("show");
  });

  startLevel(0);
  showMenu();
})();
