# GNOME Grid Calculator

![preview](preview.gif)
A pixel-faithful reproduction of the Linux GNOME Calculator. The layout is **CSS Grid** with relative units (`rem`, `em`, `dvh`); the interaction layer now runs on **jQuery 4**, replacing the original vanilla DOM code. Same features as before: delegated keypad events, a reactive undo button, a scrollable history log, multi-level undo, and a whitelisted expression evaluator.

---

## Files

| File               | Role                                                                    |
| :----------------- | :---------------------------------------------------------------------- |
| `index.html`       | Markup, jQuery CDN tag, script loading order                            |
| `style.css`        | Grid layout and dark theme (unchanged by the migration)                 |
| `script-jquery.js` | Active application code, written against the jQuery API                 |
| `script-util.js`   | Shared `evaluate()` used by the app;                                    |
| `script.js`        | Legacy vanilla implementation, kept for comparison and no longer loaded |

Loading order in `index.html` matters: jQuery first (plain tag in `<head>`), then the two local scripts with `defer` at the end of `<body>`. Deferred scripts run in document order, so `evaluate()` from `script-util.js` exists before `script-jquery.js` wires up the UI.

```html
<script
  src="https://code.jquery.com/jquery-4.1.0.min.js"
  integrity="sha256-hjRvPkFLO1JGZFMXGrzdpG6TlsHDyjp4PQeqLWRcMzk="
  crossorigin="anonymous"
></script>
...
<script type="text/javascript" src="script-util.js" defer></script>
<script type="text/javascript" src="script-jquery.js" defer></script>
```

The `integrity` hash pins the exact CDN file: if the served bytes ever differ, the browser refuses to execute them.

---

## Overview

The migration kept the architecture and swapped the DOM calls. State still lives in plain variables (`currentExpression`, `historyStack`, `undoStack`), and the evaluator is untouched. What changed is how the code selects elements, listens for clicks, and writes to the page:

- **jQuery selections** cached once at startup instead of `getElementById` / `querySelector`.
- **Delegated `.on("click", "button", ...)`** on the keypad, replacing the manual `e.target.closest("button")` guard.
- **`.text()`, `.empty()`, `.append()`** for display updates and history rendering; the `createEl` helper is gone.
- **`.scrollTop()` / `.prop("scrollHeight")`** for auto-scroll, replacing `scrollTo({ top, behavior })`.
- **`.toggleClass("active", on)`** driven by the same `MutationObserver` as before.

---

### Step 1: Selections and State

`$()` returns a jQuery set, not a raw element. The sets are cached once so no selector runs during input:

```javascript
const entryDisplay = $("#entry");
const historyDisplay = $("#history");
const keypad = $(".keypad");
const undoBtn = $("#undo");

let currentExpression = "";
const historyStack = [];
const undoStack = [];
```

> [!NOTE]
> A jQuery set wraps the matched elements. When a browser API needs the real node, unwrap it with `[0]` — the `MutationObserver` below does exactly that.

---

### Step 2: Delegated Keypad Events

The vanilla version attached one listener and called `e.target.closest("button")` to survive clicks landing on the nested `<sup>2</sup>` inside the square key. jQuery's delegated form handles this itself: the selector argument filters the event path, and `this` inside the handler is the matched button.

```javascript
keypad.on("click", "button", function () {
  const id = this.id;

  if (id === "clear") {
    updateDisplay("");
    return;
  }

  if (id === "equal") {
    // evaluate, log to history, show result...
    return;
  }

  if (tokenMap[id] !== undefined) {
    updateDisplay(currentExpression + tokenMap[id]);
  }
});
```

One listener still covers all 24 keys, and the handler uses a regular `function` (not an arrow) so jQuery can bind `this` to the button.

---

### Step 3: Declarative Token Mapping

Unchanged by the migration. Each button carries a semantic `id`, and `tokenMap` translates it into the character appended to the expression:

```javascript
const tokenMap = {
  zero: "0",
  one: "1",
  // ...digits...
  decimal: ".",
  plus: "+",
  subtract: "−",
  times: "×",
  divide: "÷",
  mod: "mod",
  percent: "%",
  "left-parent": "(",
  "right-parent": ")",
  pi: "π",
  root: "√(",
  square: "²",
};
```

---

### Step 4: Display Pipeline and Undo Snapshots

`updateDisplay()` remains the single writer of the expression. The only migration change is the last line: `.text()` replaces `textContent`. Passing a value sets the text; the setter escapes content, so no HTML can leak in through the display.

```javascript
function updateDisplay(newExpression, saveToUndo = true) {
  if (saveToUndo && newExpression !== currentExpression) {
    undoStack.push(currentExpression);
  }
  currentExpression = newExpression;
  entryDisplay.text(currentExpression);
}
```

Undo pops a snapshot and writes it back with `saveToUndo = false`, so reverting never records itself:

```javascript
undoBtn.on("click", function () {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
});
```

---

### Step 5: Reactive Undo Button

`MutationObserver` is a browser API, so it stays native. Two jQuery touches: the observer watches `entryDisplay[0]` (the raw node), and the callback collapses the old if/else into one `.toggleClass()` call with a boolean:

```javascript
const entryWatcher = new MutationObserver(() => {
  const toggleOn = undoStack.length > 0;
  undoBtn.toggleClass("active", toggleOn);
});

entryWatcher.observe(entryDisplay[0], {
  childList: true,
  characterData: true,
  subtree: true,
});
```

Whenever `.text()` mutates `#entry`, the observer fires and the Undo button brightens or dims based on the stack depth.

---

### Step 6: History Rendering and Auto-Scroll

The vanilla `createEl` helper built nodes attribute by attribute. jQuery's `$("<div>", { ... })` constructor does the same in one call, and `.empty()` replaces `replaceChildren()`:

```javascript
function updateHistory(expr) {
  historyDisplay.empty();
  historyStack.push(expr);

  historyStack.forEach((h) => {
    const historyItem = $("<div>", {
      class: "history-item",
      text: h,
    });
    historyDisplay.append(historyItem);
  });

  historyDisplay.scrollTop(historyDisplay.prop("scrollHeight"));
}
```

`text: h` sets text content, not HTML, so history entries stay inert strings. For scrolling, `.prop("scrollHeight")` reads the DOM property (jQuery has no `.scrollHeight()` shortcut), and `.scrollTop(value)` jumps the panel to its newest entry.

---

### Step 7: Shared Evaluation Engine

`evaluate()` moved out of the app file into `script-util.js` during the migration, unchanged. It translates calculator notation into JavaScript arithmetic:

| Display Glyph | Transformation Target | Example                   |
| :------------ | :-------------------- | :------------------------ |
| `×`           | `*`                   | `6 × 7` → `6 * 7`         |
| `÷`           | `/`                   | `8 ÷ 2` → `8 / 2`         |
| `−` (minus)   | `-` (hyphen)          | `10 − 4` → `10 - 4`       |
| `%`           | `/100`                | `50%` → `50/100`          |
| `mod`         | `%`                   | `7 mod 3` → `7 % 3`       |
| `²`           | `**2`                 | `5²` → `5**2`             |
| `π`           | `Math.PI`             | `2π` → `2*Math.PI`        |
| `√(...)`      | `Math.sqrt(...)`      | `√(16)` → `Math.sqrt(16)` |

Before anything executes, a whitelist rejects every character and identifier the parser cannot produce:

```javascript
// Whitelist: digits and operators, plus only the Math tokens generated above
if (!/^(?:[0-9+\-*/%().\s]|Math\.PI|Math\.sqrt)+$/.test(parsed)) {
  throw new Error("Invalid characters in expression");
}

const result = new Function(`return (${parsed})`)();
if (!Number.isFinite(result)) {
  throw new Error("Math Error");
}

// Round floating-point inaccuracies (e.g., 0.1 + 0.2)
return Number(result.toPrecision(12)).toString();
```

The `%` in the character class is required: `mod` parses to JavaScript's `%` operator, so a whitelist without it rejects every modulo expression.

---

## Vanilla → jQuery Cheat Sheet

| Task             | Vanilla (old `script.js`)                                       | jQuery (`script-jquery.js`)                       |
| :--------------- | :-------------------------------------------------------------- | :------------------------------------------------ |
| Select by id     | `document.getElementById("entry")`                              | `$("#entry")`                                     |
| Select by class  | `document.querySelector(".keypad")`                             | `$(".keypad")`                                    |
| Delegated click  | `addEventListener("click", ...)` + `e.target.closest("button")` | `.on("click", "button", function () { this.id })` |
| Set display text | `el.textContent = value`                                        | `$el.text(value)`                                 |
| Clear children   | `el.replaceChildren()`                                          | `$el.empty()`                                     |
| Build a node     | `createEl("div", { class }, text)` helper                       | `$("<div>", { class, text })`                     |
| Append           | `el.append(node)`                                               | `$el.append($node)`                               |
| Scroll to bottom | `el.scrollTo({ top: el.scrollHeight })`                         | `$el.scrollTop($el.prop("scrollHeight"))`         |
| Toggle class     | `classList.toggle("active", bool)`                              | `$el.toggleClass("active", bool)`                 |
| Raw node access  | already a node                                                  | `$el[0]`                                          |
