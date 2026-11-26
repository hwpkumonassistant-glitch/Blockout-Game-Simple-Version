// Pure game rules, shared by the game and the level checker.
var Rules = (function () {
  var DIRS = {
    up: { dx: 0, dy: -1, side: "top" },
    down: { dx: 0, dy: 1, side: "bottom" },
    left: { dx: -1, dy: 0, side: "left" },
    right: { dx: 1, dy: 0, side: "right" },
  };

  // Turn a level definition into { w, h, pieces: [{id, color, cells:[[dx,dy]], x, y}], gates }
  function parseLevel(level) {
    var h = level.grid.length;
    var w = level.grid[0].length;
    var found = {};
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var ch = level.grid[y][x];
        if (ch === ".") continue;
        (found[ch] = found[ch] || []).push([x, y]);
      }
    }
    var pieces = Object.keys(found).map(function (id) {
      var abs = found[id];
      var minX = Math.min.apply(null, abs.map(function (c) { return c[0]; }));
      var minY = Math.min.apply(null, abs.map(function (c) { return c[1]; }));
      return {
        id: id,
        color: level.pieces[id],
        x: minX,
        y: minY,
        cells: abs.map(function (c) { return [c[0] - minX, c[1] - minY]; }),
      };
    });
    return { w: w, h: h, pieces: pieces, gates: level.gates };
  }

  // Occupancy grid: cell -> piece index, or -1.
  function occupancy(board, pieces) {
    var occ = new Array(board.w * board.h).fill(-1);
    pieces.forEach(function (p, i) {
      if (p.gone) return;
      p.cells.forEach(function (c) {
        occ[(p.y + c[1]) * board.w + (p.x + c[0])] = i;
      });
    });
    return occ;
  }

  // Can piece i move one cell in direction dir while staying on the board?
  function canStep(board, pieces, occ, i, dir) {
    var p = pieces[i];
    var d = DIRS[dir];
    for (var k = 0; k < p.cells.length; k++) {
      var nx = p.x + p.cells[k][0] + d.dx;
      var ny = p.y + p.cells[k][1] + d.dy;
      if (nx < 0 || ny < 0 || nx >= board.w || ny >= board.h) return false;
      var o = occ[ny * board.w + nx];
      if (o !== -1 && o !== i) return false;
    }
    return true;
  }

  // Can piece i slide out of the board through a gate in direction dir?
  // It must be touching that wall, match the gate's colour, fit inside the
  // gate's span, and have a clear path for every cell.
  function exitGate(board, pieces, occ, i, dir) {
    var p = pieces[i];
    var d = DIRS[dir];
    var horizontal = d.dy !== 0; // gate on top/bottom spans columns
    var touching = p.cells.some(function (c) {
      var nx = p.x + c[0] + d.dx;
      var ny = p.y + c[1] + d.dy;
      return nx < 0 || ny < 0 || nx >= board.w || ny >= board.h;
    });
    if (!touching) return null;
    var lo = Infinity, hi = -Infinity;
    p.cells.forEach(function (c) {
      var v = horizontal ? p.x + c[0] : p.y + c[1];
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    });
    var gate = null;
    for (var g = 0; g < board.gates.length; g++) {
      var gt = board.gates[g];
      if (gt.side === d.side && gt.color === p.color && lo >= gt.start && hi < gt.start + gt.len) {
        gate = gt;
        break;
      }
    }
    if (!gate) return null;
    for (var k = 0; k < p.cells.length; k++) {
      var x = p.x + p.cells[k][0] + d.dx;
      var y = p.y + p.cells[k][1] + d.dy;
      while (x >= 0 && y >= 0 && x < board.w && y < board.h) {
        var o = occ[y * board.w + x];
        if (o !== -1 && o !== i) return null;
        x += d.dx;
        y += d.dy;
      }
    }
    return gate;
  }

  return { DIRS: DIRS, parseLevel: parseLevel, occupancy: occupancy, canStep: canStep, exitGate: exitGate };
})();

if (typeof module !== "undefined") module.exports = Rules;
