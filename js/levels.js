// Bubble levels.
// grid: one character per cell. "." is empty, any other letter is part of a piece.
// pieces: maps each piece letter to its colour.
// gates: openings in the wall. A piece can leave through a gate of its own colour
//        when the whole piece fits inside the gate's span.
//        side: "top" | "bottom" | "left" | "right"
//        start: first column (top/bottom) or row (left/right) of the opening
//        len: how many cells wide the opening is
var LEVELS = [
  {
    name: "First Pop",
    grid: [
      "RR..",
      "RR..",
      "..BB",
      "..BB",
    ],
    pieces: { R: "red", B: "blue" },
    gates: [
      { side: "top", start: 2, len: 2, color: "red" },
      { side: "bottom", start: 0, len: 2, color: "blue" },
    ],
  },
  {
    name: "Make Room",
    grid: [
      "RRR.G",
      "R...G",
      "..BBG",
      "YY.B.",
      "YY.B.",
    ],
    pieces: { R: "red", G: "green", B: "blue", Y: "yellow" },
    gates: [
      { side: "right", start: 0, len: 2, color: "red" },
      { side: "bottom", start: 4, len: 1, color: "green" },
      { side: "top", start: 2, len: 2, color: "blue" },
      { side: "top", start: 0, len: 2, color: "yellow" },
    ],
  },
  {
    name: "Traffic Jam",
    grid: [
      "AAB.CC",
      "A.B..C",
      "DDB..C",
      ".EE.FF",
      ".E..F.",
      "GGG...",
    ],
    pieces: { A: "red", B: "blue", C: "green", D: "yellow", E: "purple", F: "orange", G: "blue" },
    gates: [
      { side: "bottom", start: 3, len: 3, color: "red" },
      { side: "left", start: 0, len: 3, color: "blue" },
      { side: "bottom", start: 0, len: 2, color: "green" },
      { side: "top", start: 2, len: 2, color: "yellow" },
      { side: "right", start: 2, len: 2, color: "purple" },
      { side: "left", start: 4, len: 2, color: "orange" },
    ],
  },
  {
    name: "Bubble Wrap",
    grid: [
      "AABBCC",
      "A.DB.C",
      "EEDDFF",
      "E.GGF.",
      "HHG..I",
      "H...II",
    ],
    pieces: {
      A: "red", B: "yellow", C: "green", D: "purple", E: "blue",
      F: "orange", G: "red", H: "green", I: "yellow",
    },
    gates: [
      { side: "top", start: 0, len: 3, color: "purple" },
      { side: "top", start: 3, len: 3, color: "blue" },
      { side: "right", start: 0, len: 2, color: "yellow" },
      { side: "right", start: 3, len: 3, color: "red" },
      { side: "bottom", start: 0, len: 3, color: "orange" },
      { side: "bottom", start: 3, len: 3, color: "green" },
    ],
  },
  {
    name: "Big Splash",
    grid: [
      "AAB.CCD",
      "A.BB.DD",
      "EE.FFF.",
      ".EG.F.H",
      "IIGG.HH",
      "I..JJ..",
      "KK.J.LL",
    ],
    pieces: {
      A: "red", B: "blue", C: "yellow", D: "green", E: "purple", F: "orange",
      G: "red", H: "blue", I: "green", J: "yellow", K: "purple", L: "orange",
    },
    gates: [
      { side: "top", start: 0, len: 3, color: "green" },
      { side: "top", start: 4, len: 3, color: "purple" },
      { side: "left", start: 0, len: 3, color: "orange" },
      { side: "left", start: 4, len: 3, color: "blue" },
      { side: "right", start: 0, len: 3, color: "yellow" },
      { side: "right", start: 4, len: 3, color: "red" },
    ],
  },
  {
    name: "Squeeze",
    grid: [
      "AAB.CCC",
      ".ABB..C",
      "DD..EE.",
      ".DFF.E.",
      "GG.FHHH",
      "G.II..H",
      "JJ.I.KK",
    ],
    pieces: {
      A: "blue", B: "red", C: "yellow", D: "green", E: "purple", F: "orange",
      G: "yellow", H: "green", I: "red", J: "purple", K: "blue",
    },
    gates: [
      { side: "top", start: 0, len: 3, color: "red" },
      { side: "top", start: 4, len: 3, color: "orange" },
      { side: "left", start: 0, len: 3, color: "purple" },
      { side: "left", start: 4, len: 3, color: "green" },
      { side: "right", start: 0, len: 3, color: "blue" },
      { side: "right", start: 4, len: 3, color: "yellow" },
    ],
  },
  {
    name: "Grand Finale",
    grid: [
      "AABBB.CC",
      "A..DB..C",
      "EE.DD.FF",
      ".EGG.HF.",
      "II.GHH..",
      ".IJJ.KKL",
      "MM.J.K.L",
      "M..NNN.L",
    ],
    pieces: {
      A: "red", B: "blue", C: "green", D: "yellow", E: "purple", F: "orange", G: "red",
      H: "blue", I: "green", J: "yellow", K: "purple", L: "orange", M: "blue", N: "red",
    },
    gates: [
      { side: "top", start: 0, len: 3, color: "yellow" },
      { side: "top", start: 5, len: 3, color: "purple" },
      { side: "left", start: 0, len: 3, color: "orange" },
      { side: "left", start: 5, len: 3, color: "red" },
      { side: "right", start: 0, len: 3, color: "green" },
      { side: "right", start: 5, len: 3, color: "blue" },
      { side: "bottom", start: 2, len: 4, color: "red" },
    ],
  },
];

if (typeof module !== "undefined") module.exports = LEVELS;
