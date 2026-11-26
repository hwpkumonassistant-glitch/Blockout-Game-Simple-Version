// Verifies every level is solvable and reports a drag count that solves it (not always the fewest).
// A "drag" moves one piece any distance (possibly around corners) or out a gate.
// Run: node tools/check-levels.js
var LEVELS = require("../js/levels.js");
var Rules = require("../js/rules.js");

var dirs = Object.keys(Rules.DIRS);

function key(pieces) {
  return pieces.map(function (p) { return p.gone ? "X" : p.x + "," + p.y; }).join("|");
}

function clone(pieces) {
  return pieces.map(function (p) { return { x: p.x, y: p.y, gone: p.gone, cells: p.cells, color: p.color }; });
}

// All states reachable by dragging piece i (without other pieces moving).
function dragTargets(board, pieces, i) {
  var out = [];
  var seen = {};
  var start = clone(pieces);
  var queue = [start];
  seen[start[i].x + "," + start[i].y] = true;
  var exited = false;
  while (queue.length) {
    var s = queue.shift();
    var occ = Rules.occupancy(board, s);
    dirs.forEach(function (dir) {
      if (!exited && Rules.exitGate(board, s, occ, i, dir)) {
        exited = true;
        var e = clone(s);
        e[i].gone = true;
        out.push(e);
      }
      if (Rules.canStep(board, s, occ, i, dir)) {
        var n = clone(s);
        n[i].x += Rules.DIRS[dir].dx;
        n[i].y += Rules.DIRS[dir].dy;
        var k = n[i].x + "," + n[i].y;
        if (!seen[k]) {
          seen[k] = true;
          queue.push(n);
          out.push(n);
        }
      }
    });
  }
  return out;
}

function solve(level) {
  var board = Rules.parseLevel(level);
  board.gates.forEach(function (g) {
    var max = g.side === "top" || g.side === "bottom" ? board.w : board.h;
    if (g.start < 0 || g.start + g.len > max) throw new Error(level.name + ": gate off wall " + JSON.stringify(g));
  });
  var startPieces = board.pieces;
  // Best-first search: always expand states with the fewest pieces left.
  // Proves solvability quickly; the drag count is an upper bound, not a minimum.
  var buckets = [];
  function push(s, d) {
    var left = s.filter(function (p) { return !p.gone; }).length;
    (buckets[left] = buckets[left] || []).push({ s: s, d: d });
  }
  var seen = {};
  seen[key(startPieces)] = true;
  push(startPieces, 0);
  var explored = 0;
  for (;;) {
    var b = 0;
    while (b < buckets.length && !(buckets[b] && buckets[b].length)) b++;
    if (b >= buckets.length) return { drags: -1, explored: explored, pieces: startPieces.length };
    var item = buckets[b].pop();
    explored++;
    if (b === 0) return { drags: item.d, explored: explored, pieces: startPieces.length };
    var s = item.s;
    for (var i = 0; i < s.length; i++) {
      if (s[i].gone) continue;
      var ts = dragTargets(board, s, i);
      for (var t = 0; t < ts.length; t++) {
        var k = key(ts[t]);
        if (!seen[k]) { seen[k] = true; push(ts[t], item.d + 1); }
      }
    }
    if (explored > 2e6) return { drags: -1, explored: explored, note: "gave up" };
  }
}

var ok = true;
LEVELS.forEach(function (lvl, n) {
  var r = solve(lvl);
  if (r.drags < 0) ok = false;
  console.log("Level " + (n + 1) + " (" + lvl.name + "): " +
    (r.drags < 0 ? "UNSOLVABLE" : "solvable in " + r.drags + " drags, " + r.pieces + " pieces") +
    " [" + r.explored + " states]");
});
process.exit(ok ? 0 : 1);
