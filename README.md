# GNOME Grid Calculator

![preview](preview.gif)
A lightweight, pixel-faithful reproduction of the Linux GNOME Calculator. Built using **CSS Grid** for a rigid two-dimensional layout, styled with **relative units** (`rem`, `em`, `dvh`), and brought to life through **vanilla JavaScript DOM manipulation**—featuring event delegation, reactive mutation observers, dynamic DOM rendering, and an undo/history stack.

---

## Overview

What began as a static slicing exercise using CSS Grid evolved into a responsive, fully interactive calculator. Rather than relying on heavyweight UI frameworks or string-interpolated `innerHTML` hacks, this project demonstrates clean, browser-native DOM programming patterns:

- **Single-listener event delegation** for efficient event handling across dozens of buttons.
- **Reactive state synchronization** using `MutationObserver` to watch the DOM and dynamically toggle UI controls.
- **Declarative token mapping** decoupling button IDs from math operators.
- **Safe expression parsing & evaluation** handling mathematical notation (`×`, `÷`, `−`, `mod`, `π`, `√`, `x²`).
- **History log & multi-level undo stack** implemented with pure DOM element construction.

---

### Step 1: Capturing the DOM Elements and Initializing State

The story begins by identifying the key interaction nodes on the page and setting up our memory state. Rather than querying the DOM repeatedly during every user stroke, we capture references to the critical display regions and initialize our tracking arrays.

```javascript
// Capturing persistent DOM references
const entryDisplay = document.getElementById("entry");
const historyDisplay = document.getElementById("history");
const keypad = document.querySelector(".keypad");
const undoBtn = document.getElementById("undo");

// State held in memory
let currentExpression = "";
const historyStack = [];
const undoStack = [];
```

> [!NOTE]
> Separating the entry display (`#entry`) from history (`#history`) lets each section maintain its own scrolling, font sizing, and visual role in the grid.

---

### Step 2: Event Delegation on the Keypad

The calculator keypad contains 24 distinct buttons. Adding an event listener to every single button would create unnecessary memory overhead and make dynamic changes fragile. Instead, we attach **one click listener** to the parent `.keypad` container and intercept clicks bubbling up.

A critical detail: the square button contains nested elements (`<span><i>x</i><sup>2</sup></span>`). If the user clicks directly on the `<sup>2</sup>`, `e.target` is the `<sup>`, not the `<button>`. Using `e.target.closest("button")` traverses up to ensure we always capture the button element regardless of where the pointer hits:

```javascript
keypad.addEventListener("click", (e) => {
  // Gracefully ignore clicks on grid gaps or between buttons
  const button = e.target.closest("button");
  if (!button) return;

  const id = button.id;
  // Handle action branches (clear, equal, or token input)...
});
```

---

### Step 3: Declarative Token Mapping

Rather than scraping button text content—which contains fragile glyphs, italic wrappers, or superscript HTML—each button carries a semantic `id` in HTML (`plus`, `root`, `pi`, `square`).

We define a clean lookup dictionary (`tokenMap`) that translates button IDs into clean math characters:

```javascript
const tokenMap = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  decimal: ".",
  plus: "+",
  subtract: "−",
  times: "×",
  divide: "÷",
  mod: "mod",
  percent: "%",
  pi: "π",
  root: "√(",
  square: "²",
  "left-parent": "(",
  "right-parent": ")",
};

if (tokenMap[id] !== undefined) {
  updateDisplay(currentExpression + tokenMap[id]);
}
```

---

### Step 4: The Display Pipeline and Undo History Tracking

Every character typed or erased flows through a unified `updateDisplay()` function. This serves as the single source of truth for the active expression.

Before mutating `currentExpression`, we push the old expression onto `undoStack`. This snapshotting enables effortless time-travel:

```javascript
function updateDisplay(newExpression, saveToUndo = true) {
  // Only record an undo snapshot if the expression actually changed
  if (saveToUndo && newExpression !== currentExpression) {
    undoStack.push(currentExpression);
  }
  currentExpression = newExpression;
  entryDisplay.textContent = currentExpression;
}
```

By passing `saveToUndo = false`, programmatic updates (like triggering an Undo) can alter the screen without poisoning the undo history.

---

### Step 5: Reactive UI with `MutationObserver`

How does the Undo button in the titlebar know when to turn bright white (`.active`) or dim back into the background?

Instead of sprinkling `undoBtn.classList.add()` / `remove()` across every single click handler, we leverage browser-native **`MutationObserver`**. It watches the `#entry` container and automatically toggles the visual state whenever the text changes:

```javascript
const entryWatcher = new MutationObserver(() => {
  if (undoStack.length > 0) {
    undoBtn.classList.toggle("active", true);
  } else {
    undoBtn.classList.toggle("active", false);
  }
});

// Observe child changes and text alterations
entryWatcher.observe(entryDisplay, {
  childList: true,
  characterData: true,
  subtree: true,
});
```

When the user clicks the Undo button, we pop the previous state and revert the display:

```javascript
undoBtn.addEventListener("click", () => {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
});
```

---

### Step 6: Safe Evaluation Engine

Human calculator notation is fundamentally different from programming language syntax. Before calculating, the engine sanitizes and transforms mathematical symbols into valid JavaScript arithmetic:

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

```javascript
function evaluate(expr) {
  let parsed = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/%/g, "/100")
    .replace(/mod/g, "%")
    .replace(/²/g, "**2")
    .replace(/(\d|\))π/g, "$1*Math.PI")
    .replace(/π/g, "Math.PI")
    .replace(/(\d)\(/g, "$1*(")
    .replace(/√\(([^)]+)\)/g, "Math.sqrt($1)")
    .replace(/√(\d+(\.\d+)?)/g, "Math.sqrt($1)");

  // Strict whitelist check prevents arbitrary script execution
  if (!/^(?:[0-9+\-*/%().\s]|Math\.PI|Math\.sqrt)+$/.test(parsed)) {
    throw new Error("Invalid characters in expression");
  }

  const result = new Function(`return (${parsed})`)();
  if (!Number.isFinite(result)) {
    throw new Error("Math Error");
  }

  // Eliminate floating point issues (e.g. 0.1 + 0.2 = 0.30000000000000004)
  return Number(result.toPrecision(12)).toString();
}
```

> [!TIP]
> Using `new Function('return (' + parsed + ')')()` scoped after a strict regex whitelist prevents malicious arbitrary code injection while supporting operator precedence and parenthesis nesting natively.

---

### Step 7: Dynamic DOM Node Creation and Auto-Scroll

When `=` is pressed, the calculation result should be saved in the scrollable `#history` log.

Instead of writing `innerHTML += '...'` (which forces the browser to discard and re-parse the entire existing DOM subtree), we use a helper `createEl` function to build dedicated DOM nodes and batch-insert them:

```javascript
function createEl(tag, attrs = {}, text = "") {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
  if (text) {
    el.textContent = text;
  }
  return el;
}

function updateHistory(expr) {
  historyDisplay.replaceChildren();
  historyStack.push(expr);

  // Render fresh items as real DOM nodes
  historyStack.forEach((h) => {
    const historyItem = createEl("div", { class: "history-item" }, h);
    historyDisplay.append(historyItem);
  });

  // Automatically scroll down to the newest result
  historyDisplay.scrollTo({
    top: historyDisplay.scrollHeight,
    behavior: "instant",
  });
}
```
