const menu = document.querySelector("#toggle");
function toggle(open) {
  menu.setAttribute("aria-expanded", String(open));
}
menu.onclick = () => toggle(menu.getAttribute("aria-expanded") !== "true");
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggle(false);
    menu.focus();
  }
});
const run = document.querySelector("#match");
if (run) {
  const samples = [
    ["Northline Studio", "INV-1042", 125000n, 125000n],
    ["Atlas Office", "PO-218", -32450n, -32450n],
    ["Harbor Supply", "PO-221", -8600n, -6800n],
  ];
  function money(cents) {
    const abs = cents < 0n ? -cents : cents;
    return (
      (cents < 0n ? "−" : "") +
      "$" +
      (abs / 100n).toLocaleString("en-US") +
      "." +
      String(abs % 100n).padStart(2, "0")
    );
  }
  const rows = document.querySelector("#rows");
  const status = document.querySelector("#result");
  const initial = status.textContent;
  let matched = false;
  function render() {
    rows.replaceChildren();
    let count = 0;
    for (const [name, ref, bank, ledger] of samples) {
      const same = bank === ledger;
      if (same) count++;
      const row = document.createElement("div");
      row.className =
        "pair entry" + (matched ? (same ? " same" : " different") : "");
      for (const amount of [bank, ledger]) {
        const item = document.createElement("div");
        const label = document.createElement("small");
        label.textContent = name + " · " + ref;
        item.append(label, money(amount));
        row.append(item);
      }
      const mark = document.createElement("span");
      mark.textContent = matched ? (same ? "✓" : "!") : "↔";
      mark.setAttribute(
        "aria-label",
        matched
          ? same
            ? "Equal amounts"
            : "Different amounts"
          : "Not compared",
      );
      mark.setAttribute("role", "img");
      row.append(mark);
      rows.append(row);
    }
    status.textContent = matched
      ? count +
        " equal amounts. PO-221 differs by " +
        money(samples[2][3] - samples[2][2]) +
        ". Review the original receipt."
      : initial;
    run.textContent = matched ? "Reset example" : "Find exact matches";
  }
  run.onclick = () => {
    matched = !matched;
    render();
  };
  render();
}
