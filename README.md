# Bubble

A simple, mobile-friendly sliding-block puzzle. Drag each bubble block out through the gate of the same colour. A block can only leave through a gate it fits inside. There is no timer.

- 5 levels (4×4 up to 7×7)
- Undo and restart
- Works with touch and mouse; progress is remembered in the browser

## Play

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

## Files

- `index.html`, `css/style.css`, `js/game.js`: the game
- `js/levels.js`: level layouts (edit here to add levels)
- `js/rules.js`: movement and exit rules
- `logo.svg`, `icon.svg`: logo and app icon
- `tools/check-levels.js`: checks every level can be solved (`node tools/check-levels.js`)
