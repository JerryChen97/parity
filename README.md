# Parity

Play: <https://jerrychen97.github.io/parity/>

A small puzzle in black and white. Jump a stone over its neighbor to take it, and finish with one stone left. Every jump moves a stone two holes, so black can only take white and white can only take black.

- Five levels, each starting with a different hole empty, and two bonus levels where the last stone must end on that hole
- Tap or drag to move; a chain of jumps by one stone counts as one move
- Undo and restart; your game is kept in the browser
- Keyboard: arrow keys and Enter, Ctrl/⌘+Z to undo
- English / 中文

Everything is one `index.html`, with no dependencies and no build step. `node --test tests/*.test.mjs` checks the levels.

---

黑白两色的小谜题：跳过相邻的子把它吃掉，最后只留一颗。每一跳都走两格，所以黑子只能吃白子，白子只能吃黑子。共五关，每关开局空的格子不同；另有两个附加关，最后一颗必须停在开局空着的那格。
