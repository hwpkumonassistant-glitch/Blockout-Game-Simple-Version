// Checks every level can be solved, using the same solver as the in-game hints.
// Prints the number of drags in the solution found (short, but not always the fewest).
// Run: node tools/check-levels.js
var LEVELS = require("../js/levels.js");
var Rules = require("../js/rules.js");

var ok = true;
LEVELS.forEach(function (lvl, n) {
  var board = Rules.parseLevel(lvl);
  board.gates.forEach(function (g) {
    var max = g.side === "top" || g.side === "bottom" ? board.w : board.h;
    if (g.start < 0 || g.start + g.len > max) throw new Error(lvl.name + ": gate off wall " + JSON.stringify(g));
  });
  var t = Date.now();
  var path = Rules.solve(board, board.pieces, 2000000);
  if (!path) ok = false;
  var moves = path ? path.filter(function (m) { return !m.exit; }).length : 0;
  console.log("Level " + (n + 1) + " (" + lvl.name + ", " + board.w + "x" + board.h + ", " + board.pieces.length + " blocks): " +
    (path ? path.length + " drags (" + moves + " repositioning)" : "UNSOLVABLE") + " in " + (Date.now() - t) + "ms");
});
process.exit(ok ? 0 : 1);
