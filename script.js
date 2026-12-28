const entryDisplay = document.getElementById("entry");
const historyDisplay = document.getElementById("history");
const keypad = document.querySelector(".keypad");
const historyStack = [];
const undoStack = [];
const undoBtn = document.getElementById("undo");

let currentExpression = "";
const entryWatcher = new MutationObserver(() => {
  if (undoStack.length > 0) {
    undoBtn.classList.toggle("active", true);
  } else {
    undoBtn.classList.toggle("active", false);
  }
});

entryWatcher.observe(entryDisplay, {
  childList: true,
  characterData: true,
  subtree: true,
});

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

function updateDisplay(newExpression, saveToUndo = true) {
  if (saveToUndo && newExpression !== currentExpression) {
    undoStack.push(currentExpression);
  }
  currentExpression = newExpression;
  entryDisplay.textContent = currentExpression;
}
function updateHistory(expr) {
  console.log("history", expr);
  historyDisplay.replaceChildren();
  historyStack.push(expr);
  historyStack.forEach((h) => {
    const historyItem = createEl("div", { class: "history-item" }, h);
    historyDisplay.append(historyItem);
  });
  historyDisplay.scrollTo({
    top: historyDisplay.scrollHeight,
    behavior: "instant",
  });
}
function evaluate(expr) {
  console.log(`Evaluating [${expr}]`);

  let parsed = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/%/g, "/100")
    .replace(/mod/g, "%")
    .replace(/²/g, "**2")
    // Handle implicit multiplication (e.g., 2π or 2(3))
    .replace(/(\d|\))π/g, "$1*Math.PI")
    .replace(/π/g, "Math.PI")
    .replace(/(\d)\(/g, "$1*(")
    // Handle square roots: √(9) or √9
    .replace(/√\(([^)]+)\)/g, "Math.sqrt($1)")
    .replace(/√(\d+(\.\d+)?)/g, "Math.sqrt($1)");

  console.log("parsed", parsed);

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
}

keypad.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;

  const id = button.id;
  console.log("id", id);

  if (id === "clear") {
    updateDisplay("");
    return;
  }

  if (id === "equal") {
    if (!currentExpression) return;
    try {
      const result = evaluate(currentExpression);
      const expressionAndResult = `${currentExpression} = ${result}`;
      updateHistory(expressionAndResult);
      updateDisplay(result);
    } catch (e) {
      console.log(e);
      entryDisplay.textContent = "Malformed expression";
    }
    return;
  }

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
    "left-parent": "(",
    "right-parent": ")",
    pi: "π",
    root: "√(",
    square: "²",
  };

  if (tokenMap[id] !== undefined) {
    updateDisplay(currentExpression + tokenMap[id]);
  }
});

undoBtn.addEventListener("click", (e) => {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
});
