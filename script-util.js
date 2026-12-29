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

const keyToIdMap = {
  0: "zero",
  1: "one",
  2: "two",
  3: "three",
  4: "four",
  5: "five",
  6: "six",
  7: "seven",
  8: "eight",
  9: "nine",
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
