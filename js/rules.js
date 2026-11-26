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

  // Every place piece i can be dragged to (others stay put), and whether it can
  // leave through a gate along the way: { spots: [{x, y}], exit: {x, y, dir} | null }.
  function reachable(board, pieces, i) {
    var p = pieces[i];
    var ox = p.x, oy = p.y;
    var occ = occupancy(board, pieces);
    p.cells.forEach(function (c) { occ[(oy + c[1]) * board.w + (ox + c[0])] = -1; });
    var seen = {}, spots = [], exit = null, queue = [[ox, oy]];
    seen[ox + "," + oy] = true;
    var dirs = Object.keys(DIRS);
    while (queue.length) {
      var cur = queue.shift();
      p.x = cur[0]; p.y = cur[1];
      for (var k = 0; k < dirs.length; k++) {
        if (!exit && exitGate(board, pieces, occ, i, dirs[k])) exit = { x: cur[0], y: cur[1], dir: dirs[k] };
        if (canStep(board, pieces, occ, i, dirs[k])) {
          var nx = cur[0] + DIRS[dirs[k]].dx, ny = cur[1] + DIRS[dirs[k]].dy;
          if (!seen[nx + "," + ny]) {
            seen[nx + "," + ny] = true;
            spots.push({ x: nx, y: ny });
            queue.push([nx, ny]);
          }
        }
      }
    }
    p.x = ox; p.y = oy;
    return { spots: spots, exit: exit };
  }

  // Find a short list of drags that clears the board from the given position.
  // Popping a block never hurts (it only frees space), so whenever one can pop
  // we take it; otherwise we search the block moves, preferring states with
  // fewer blocks left. Returns [{i, x, y, exit: dir|null}] or null.
  function solve(board, pieces, maxNodes) {
    maxNodes = maxNodes || 200000;
    var W = 3;
    function copy(ps) { return ps.map(function (p) { return { x: p.x, y: p.y, gone: p.gone, cells: p.cells, color: p.color }; }); }
    function key(ps) { return ps.map(function (p) { return p.gone ? "X" : p.x + "," + p.y; }).join("|"); }
    function left(ps) { return ps.filter(function (p) { return !p.gone; }).length; }
    var heap = [];
    function push(n) {
      heap.push(n);
      for (var c = heap.length - 1; c > 0;) {
        var par = (c - 1) >> 1;
        if (heap[par].f <= heap[c].f) break;
        var t = heap[par]; heap[par] = heap[c]; heap[c] = t; c = par;
      }
    }
    function pop() {
      var top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (var c = 0;;) {
          var l = 2 * c + 1, r = l + 1, m = c;
          if (l < heap.length && heap[l].f < heap[m].f) m = l;
          if (r < heap.length && heap[r].f < heap[m].f) m = r;
          if (m === c) break;
          var t = heap[m]; heap[m] = heap[c]; heap[c] = t; c = m;
        }
      }
      return top;
    }
    var start = copy(pieces);
    var seen = {};
    seen[key(start)] = true;
    push({ s: start, g: 0, f: W * left(start), parent: null, move: null });
    var count = 0;
    while (heap.length && count++ < maxNodes) {
      var node = pop();
      var s = node.s;
      if (left(s) === 0) {
        var path = [];
        for (var n = node; n.parent; n = n.parent) path.unshift(n.move);
        return path;
      }
      var children = [];
      var popped = false;
      for (var i = 0; i < s.length && !popped; i++) {
        if (s[i].gone) continue;
        var r = reachable(board, s, i);
        if (r.exit) {
          var e = copy(s);
          e[i].gone = true;
          children = [{ s: e, move: { i: i, x: r.exit.x, y: r.exit.y, exit: r.exit.dir } }];
          popped = true;
          break;
        }
        r.spots.forEach(function (spot) {
          var m = copy(s);
          m[i].x = spot.x; m[i].y = spot.y;
          children.push({ s: m, move: { i: i, x: spot.x, y: spot.y, exit: null } });
        });
      }
      children.forEach(function (ch) {
        var k = key(ch.s);
        if (seen[k]) return;
        seen[k] = true;
        push({ s: ch.s, g: node.g + 1, f: node.g + 1 + W * left(ch.s), parent: node, move: ch.move });
      });
    }
    return null;
  }

  return { DIRS: DIRS, parseLevel: parseLevel, occupancy: occupancy, canStep: canStep, exitGate: exitGate, reachable: reachable, solve: solve };
})();

if (typeof module !== "undefined") module.exports = Rules;
