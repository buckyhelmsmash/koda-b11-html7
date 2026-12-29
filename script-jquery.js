const entryDisplay = $("#entry");
const historyDisplay = $("#history");
const keypad = $(".keypad");
const historyStack = [];
const undoStack = [];
const undoBtn = $("#undo");

let currentExpression = "";
const entryWatcher = new MutationObserver(() => {
  const toggleOn = undoStack.length > 0;
  undoBtn.toggleClass("active", toggleOn);
});

entryWatcher.observe(entryDisplay[0], {
  childList: true,
  characterData: true,
  subtree: true,
});

function updateDisplay(newExpression, saveToUndo = true) {
  if (saveToUndo && newExpression !== currentExpression) {
    undoStack.push(currentExpression);
  }
  currentExpression = newExpression;
  entryDisplay.text(currentExpression);
}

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

keypad.on("click", "button", function () {
  const id = this.id;
  console.log(id);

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
      entryDisplay.text("Malformed expression");
    }
    return;
  }

  if (tokenMap[id] !== undefined) {
    updateDisplay(currentExpression + tokenMap[id]);
  }
});

undoBtn.on("click", function () {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
});
