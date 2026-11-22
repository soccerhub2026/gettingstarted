const resultElement = document.querySelector("#result");
const historyElement = document.querySelector("#history");
let expression = "";

function updateDisplay() {
  resultElement.textContent = expression || "0";
}

function appendValue(value) {
  const endsWithOperator = /[+\-*/%]$/.test(expression);
  if (endsWithOperator && /[+\-*/%]/.test(value)) {
    expression = expression.slice(0, -1) + value;
  } else {
    expression += value;
  }
  updateDisplay();
}

async function calculate() {
  if (!expression) return;

  try {
    const response = await fetch("/api/calc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ expression }),
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Calculation failed");
    }

    historyElement.textContent = expression + " =";
    expression = String(data.result);
    updateDisplay();
  } catch (error) {
    historyElement.textContent = "";
    resultElement.textContent = error.message;
  }
}

document.querySelectorAll("[data-value]").forEach((button) => {
  button.addEventListener("click", () => appendValue(button.dataset.value));
});

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => {
    const action = button.dataset.action;
    if (action === "clear") {
      expression = "";
      historyElement.textContent = "";
      updateDisplay();
    } else if (action === "backspace") {
      expression = expression.slice(0, -1);
      updateDisplay();
    } else if (action === "equals") {
      calculate();
    }
  });
});

document.addEventListener("keydown", (event) => {
  if (/^[0-9.+\-*/%]$/.test(event.key)) {
    appendValue(event.key);
  } else if (event.key === "Enter" || event.key === "=") {
    event.preventDefault();
    calculate();
  } else if (event.key === "Backspace") {
    expression = expression.slice(0, -1);
    updateDisplay();
  } else if (event.key === "Escape") {
    expression = "";
    historyElement.textContent = "";
    updateDisplay();
  }
});
