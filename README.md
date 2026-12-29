# GNOME Grid Calculator

![preview](preview.gif)
A pixel-faithful reproduction of the Linux GNOME Calculator. The layout is **CSS Grid** with relative units (`rem`, `em`, `dvh`); the interaction layer runs on **jQuery 4**, replacing the original vanilla DOM code. Input works from both the on-screen keypad and the physical keyboard, with visual press feedback on every key, a reactive undo button (also bound to Ctrl/Cmd+Z), a scrollable history log, multi-level undo, and a whitelisted expression evaluator.

---

## Files

| File               | Role                                                                                                |
| :----------------- | :-------------------------------------------------------------------------------------------------- |
| `index.html`       | Markup, jQuery CDN tag, script loading order                                                        |
| `style.css`        | Grid layout, dark theme, and the shared press-feedback style                                        |
| `script-jquery.js` | jQuery wiring: cached selections, event listeners, display and history rendering                    |
| `script-util.js`   | Input-independent logic: `evaluate()`, token/key maps, `onKeypadPress()` dispatcher, `flashButtn()` |
| `script.js`        | Legacy vanilla implementation, kept for comparison and no longer loaded                             |

The split follows one rule: `script-util.js` knows _what a button press means_, `script-jquery.js` knows _where presses come from and how the page updates_. Both mouse clicks and keyboard events funnel into the same `onKeypadPress()` dispatcher, so the two input paths cannot drift apart.

Loading order in `index.html` matters: jQuery first (plain tag in `<head>`), then the two local scripts with `defer` at the end of `<body>`. Deferred scripts run in document order, so the maps and helpers from `script-util.js` exist before `script-jquery.js` wires up the UI.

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

State lives in plain variables (`currentExpression`, `historyStack`, `undoStack`), and every expression change flows through one `updateDisplay()` writer. On top of that:

- **Two input paths, one dispatcher.** Keypad clicks and `keydown` events both resolve to a button id and call `onKeypadPress(id)`.
- **Keyboard support** that stays out of the browser's way: Ctrl/Cmd+Z undoes, Backspace deletes one character, and any other Ctrl/Cmd/Alt combination is left alone.
- **Press feedback** for keyboard input via a timed `.pressed` class, sharing one CSS rule with the native `:active` state of mouse clicks.
- **Delegated `.on("click", "button", ...)`** on the keypad, so one listener covers all 24 keys.
- **Reactive undo button** driven by a `MutationObserver` on the entry display.
- **Whitelisted evaluation** of calculator notation (`×`, `÷`, `−`, `mod`, `π`, `√`, `x²`).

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

### Step 2: One Dispatcher, Two Input Paths

The keypad listener does almost nothing itself: it resolves the clicked button's id and hands it to `onKeypadPress()`. jQuery's delegated form handles clicks landing on the nested `<sup>2</sup>` inside the square key, and `this` is the matched button (hence the regular `function`, not an arrow).

```javascript
keypad.on("click", "button", function () {
  const id = this.id;
  console.log(id);

  onKeypadPress(id);
});
```

`onKeypadPress()` lives in `script-util.js` and owns the three branches — clear, evaluate, or append a token:

```javascript
function onKeypadPress(btnId) {
  if (btnId === "clear") {
    updateDisplay("");
    return;
  }
  if (btnId === "equal") {
    if (!currentExpression) return;
    try {
      const result = evaluate(currentExpression);
      const expressionAndResult = `${currentExpression} = ${result}`;
      updateHistory(expressionAndResult);
      updateDisplay(result);
    } catch (e) {
      console.log(e);
      entryDisplay.text("Malformed expression");
    }
    return;
  }

  if (tokenMap[btnId] !== undefined) {
    updateDisplay(currentExpression + tokenMap[btnId]);
  }
}
```

Because the keyboard path calls the same function, a keyboard `Enter` and a mouse click on `=` run identical code.

---

### Step 3: Token and Key Maps

Two declarative maps in `script-util.js` keep glyph handling out of the event handlers. `tokenMap` translates a button id into the character appended to the expression:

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

`keyToIdMap` translates a physical `e.key` into a button id, so the keyboard reuses the whole pipeline:

```javascript
const keyToIdMap = {
  0: "zero",
  // ...digits...
  ".": "decimal",
  "+": "plus",
  "-": "subtract",
  "*": "times",
  "/": "divide",
  "%": "percent",
  "(": "left-parent",
  ")": "right-parent",
  Enter: "equal",
  "=": "equal",
  Escape: "clear",
  p: "pi",
  m: "mod",
  r: "root",
};
```

Digits and arithmetic keys map straight through; `Enter` and `=` both evaluate, `Escape` clears, and the letter shortcuts `p`, `m`, `r` reach π, mod, and √ which have no natural keyboard glyph.

---

### Step 4: Keyboard Input

A single delegated `keydown` listener on `document` handles everything, in a deliberate order:

```javascript
$(document).on("keydown", function (e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
    e.preventDefault();
    undo();
    flashButtn("undo");
    return;
  }

  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === "Backspace") {
    e.preventDefault();
    if (currentExpression.length > 0) {
      updateDisplay(currentExpression.slice(0, -1));
    }
    return;
  }

  const buttonId = keyToIdMap[e.key];
  if (buttonId) {
    e.preventDefault();
    onKeypadPress(buttonId);
    flashButtn(buttonId);
  }
});
```

The order protects the browser's own shortcuts:

1. **Ctrl/Cmd+Z first**, before the modifier guard, so undo works as a shortcut and `preventDefault()` suppresses the browser's native undo. `e.key.toLowerCase()` covers both `z` and `Z` (Shift held).
2. **Then the modifier bail-out.** Any other Ctrl/Cmd/Alt combination returns untouched — Ctrl+C still copies, Ctrl+R still reloads, Ctrl+F still opens find.
3. **Backspace** deletes the last character and is prevented from navigating back in history. It goes through `updateDisplay()`, so a deletion is itself undoable.
4. **Mapped keys** are prevented (typing `/` must not trigger Firefox's quick-find) and dispatched exactly like a click, plus a flash so the user sees which key fired.

Unmapped keys fall through with no `preventDefault()`, so Tab, F5, and friends behave normally.

---

### Step 5: Press Feedback

Mouse presses get feedback for free from CSS `:active`. Keyboard events never trigger `:active`, so `flashButtn()` applies a `.pressed` class for 120ms and both selectors share one rule:

```css
.keypad button:active,
.keypad button.pressed,
#undo:active,
#undo.pressed {
  transform: scale(0.95);
  filter: brightness(0.85);
}
```

```javascript
function flashButtn(btnId) {
  const btn = $(`#${btnId}`);
  if (!btn.length) return;

  clearTimeout(btn.data("flash"));
  btn.addClass("pressed");

  const timeout = setTimeout(() => {
    btn.removeClass("pressed");
  }, 120);

  btn.data("flash", timeout);
}
```

Two details make rapid typing safe. The `!btn.length` guard skips ids with no matching element. And each button stores its pending timeout id in jQuery's `.data()` store; a new flash clears the old timer first, so hammering a key restarts the 120ms window instead of letting a stale timer strip the class mid-press.

---

### Step 6: Display Pipeline and Undo

`updateDisplay()` remains the single writer of the expression, pushing a snapshot before every real change:

```javascript
function updateDisplay(newExpression, saveToUndo = true) {
  if (saveToUndo && newExpression !== currentExpression) {
    undoStack.push(currentExpression);
  }
  currentExpression = newExpression;
  entryDisplay.text(currentExpression);
}
```

Undo was extracted into its own function once two callers needed it — the titlebar button and the Ctrl/Cmd+Z shortcut:

```javascript
function undo() {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
}

undoBtn.on("click", function () {
  undo();
});
```

`saveToUndo = false` keeps reverting from recording itself. Backspace deletions pass through the default `true`, which is why Ctrl+Z can restore a deleted character.

---

### Step 7: Reactive Undo Button

`MutationObserver` is a browser API, so it stays native. The observer watches `entryDisplay[0]` (the raw node), and one `.toggleClass()` call with a boolean drives the visual state:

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

Whenever `.text()` mutates `#entry` — from a click, a keystroke, or an undo — the observer fires and the Undo button brightens or dims based on the stack depth. No handler has to remember to update it.

---

### Step 8: History Rendering and Auto-Scroll

`$("<div>", { ... })` builds each history entry in one call, `.empty()` clears the panel, and `.scrollTop()` jumps to the newest result:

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

`text: h` sets text content, not HTML, so history entries stay inert strings. `.prop("scrollHeight")` reads the DOM property (jQuery has no `.scrollHeight()` shortcut).

---

### Step 9: Evaluation Engine

`evaluate()` lives in `script-util.js`, untouched by the keyboard work. It translates calculator notation into JavaScript arithmetic:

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

The `%` in the character class is required: `mod` parses to JavaScript's `%` operator, so a whitelist without it rejects every modulo expression. The keyboard path adds no new exposure — `keyToIdMap` only produces ids that already exist on the keypad, and every expression still passes the same whitelist.

---

## Keyboard Reference

| Key                       | Action                                      |
| :------------------------ | :------------------------------------------ |
| `0`–`9`, `.`              | Append digit / decimal point                |
| `+` `-` `*` `/` `%`       | Append operator (shown as `+ − × ÷ %`)      |
| `(` `)`                   | Parentheses                                 |
| `Enter` or `=`            | Evaluate                                    |
| `Escape`                  | Clear                                       |
| `Backspace`               | Delete last character (undoable)            |
| `Ctrl/Cmd+Z`              | Undo                                        |
| `p` / `m` / `r`           | π / mod / √                                 |
| Other Ctrl/Cmd/Alt combos | Untouched — browser shortcuts work normally |

---

## Vanilla → jQuery Cheat Sheet

| Task             | Vanilla (old `script.js`)                                       | jQuery (`script-jquery.js`)                       |
| :--------------- | :-------------------------------------------------------------- | :------------------------------------------------ |
| Select by id     | `document.getElementById("entry")`                              | `$("#entry")`                                     |
| Select by class  | `document.querySelector(".keypad")`                             | `$(".keypad")`                                    |
| Delegated click  | `addEventListener("click", ...)` + `e.target.closest("button")` | `.on("click", "button", function () { this.id })` |
| Document keydown | `document.addEventListener("keydown", ...)`                     | `$(document).on("keydown", ...)`                  |
| Set display text | `el.textContent = value`                                        | `$el.text(value)`                                 |
| Clear children   | `el.replaceChildren()`                                          | `$el.empty()`                                     |
| Build a node     | `createEl("div", { class }, text)` helper                       | `$("<div>", { class, text })`                     |
| Append           | `el.append(node)`                                               | `$el.append($node)`                               |
| Scroll to bottom | `el.scrollTo({ top: el.scrollHeight })`                         | `$el.scrollTop($el.prop("scrollHeight"))`         |
| Toggle class     | `classList.toggle("active", bool)`                              | `$el.toggleClass("active", bool)`                 |
| Per-element data | `WeakMap` or dataset attributes                                 | `$el.data("flash", timeoutId)`                    |
| Raw node access  | already a node                                                  | `$el[0]`                                          |
