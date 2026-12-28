const entryDisplay = document.getElementById("entry");
const historyDisplay = document.getElementById("history");
const keypad = document.querySelector(".keypad");

let currentExpression = "";

function updateDisplay(newExpression) {
  currentExpression = newExpression;
  entryDisplay.textContent = currentExpression;
}

keypad.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;

  const id = button.id;

  if (id === "clear") {
    updateDisplay("");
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
    substract: "−",
    times: "×",
    divide: "÷",
    mod: " mod ",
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
