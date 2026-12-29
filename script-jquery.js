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
function undo() {
  if (undoStack.length > 0) {
    const prevExpr = undoStack.pop();
    updateDisplay(prevExpr, false);
  }
}
keypad.on("click", "button", function () {
  const id = this.id;
  console.log(id);

  onKeypadPress(id);
});

undoBtn.on("click", function () {
  undo();
});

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
