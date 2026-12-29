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
