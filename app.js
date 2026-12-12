const HORIZONS = [3, 5, 10];
const CHART_YEARS = 10;
const MILESTONES = [3, 5, 10];

const monthlyInput = document.querySelector("#monthly");
const rateInput = document.querySelector("#rate");
const initialInput = document.querySelector("#initial");
const errorEl = document.querySelector("#form-error");
const chartEl = document.querySelector("#chart");

function formatWon(value) {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}${Math.abs(rounded).toLocaleString("ko-KR")}원`;
}

function formatCompact(value) {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const abs = Math.abs(rounded);
  if (abs < 10000) {
    return `${sign}${abs.toLocaleString("ko-KR")}원`;
  }
  const manTotal = Math.round(abs / 10000);
  const eok = Math.floor(manTotal / 10000);
  const man = manTotal % 10000;
  if (eok > 0 && man > 0) {
    return `${sign}${eok.toLocaleString("ko-KR")}억 ${man.toLocaleString("ko-KR")}만`;
  }
  if (eok > 0) {
    return `${sign}${eok.toLocaleString("ko-KR")}억`;
  }
  return `${sign}${man.toLocaleString("ko-KR")}만`;
}

function futureValue(initial, monthly, annualRate, months) {
  const contributed = initial + monthly * months;
  if (months === 0 || annualRate === 0) {
    return { balance: contributed, contributed, gain: 0 };
  }
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const growth = Math.pow(1 + monthlyRate, months);
  const balance = initial * growth + (monthly * (growth - 1)) / monthlyRate;
  return { balance, contributed, gain: balance - contributed };
}

function readAmount(input) {
  if (input.value.trim() === "") return null;
  const value = Number(input.value);
  if (!Number.isFinite(value)) return null;
  return value;
}

function readInputs() {
  const monthly = readAmount(monthlyInput);
  const ratePercent = readAmount(rateInput);
  const initial = readAmount(initialInput);

  if (monthly === null || ratePercent === null || initial === null) {
    return { error: "저축액, 수익률, 현재 자산을 숫자로 입력해 주세요." };
  }
  if (monthly < 0 || initial < 0) {
    return { error: "저축액과 현재 자산은 0 이상이어야 합니다." };
  }
  if (ratePercent <= -100) {
    return { error: "연 수익률은 -100%보다 커야 합니다." };
  }

  return {
    monthly,
    annualRate: ratePercent / 100,
    initial,
    ratePercent,
  };
}

function signOf(value) {
  const rounded = Math.round(value);
  if (rounded > 0) return "pos";
  if (rounded < 0) return "neg";
  return "zero";
}

function renderCards(inputs) {
  for (const years of HORIZONS) {
    const card = document.querySelector(`.card[data-years="${years}"]`);
    const result = futureValue(inputs.initial, inputs.monthly, inputs.annualRate, years * 12);
    card.querySelector('[data-field="balance"]').textContent = formatWon(result.balance);
    card.querySelector('[data-field="contributed"]').textContent = formatWon(result.contributed);
    const gain = card.querySelector('[data-field="gain"]');
    gain.textContent = formatWon(result.gain);
    gain.dataset.sign = signOf(result.gain);
  }
}

function clearCards() {
  for (const field of document.querySelectorAll(".card [data-field]")) {
    field.textContent = "—";
    delete field.dataset.sign;
  }
}

function niceTicks(min, max, count) {
  const span = max - min;
  const rough = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const residual = rough / mag;
  let step = mag;
  if (residual >= 7.5) step = 10 * mag;
  else if (residual >= 3.5) step = 5 * mag;
  else if (residual >= 1.5) step = 2 * mag;

  const ticks = [];
  const start = Math.ceil((min - step * 1e-8) / step) * step;
  for (let value = start; value <= max + step * 1e-6; value += step) {
    const snapped = Math.round(value / step) * step;
    if (snapped >= min - step * 0.01 && snapped <= max + step * 0.01) {
      ticks.push(snapped);
    }
  }
  return ticks;
}

function renderChart(inputs) {
  const series = [];
  for (let year = 0; year <= CHART_YEARS; year += 1) {
    series.push({
      year,
      ...futureValue(inputs.initial, inputs.monthly, inputs.annualRate, year * 12),
    });
  }

  const values = series.map((point) => point.balance);
  let min = Math.min(0, ...values);
  let max = Math.max(0, ...values);
  if (min === max) max = min + 1;

  const width = 640;
  const height = 320;
  const pad = { l: 96, r: 18, t: 32, b: 36 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const xOf = (year) => pad.l + (year / CHART_YEARS) * plotW;
  const yOf = (value) => pad.t + ((max - value) / (max - min)) * plotH;

  const ticks = niceTicks(min, max, 4);
  const grid = ticks
    .map((tick) => {
      const y = yOf(tick).toFixed(1);
      return `<line x1="${pad.l}" y1="${y}" x2="${width - pad.r}" y2="${y}" stroke="#e4dccf" stroke-width="1"></line>
        <text x="${pad.l - 8}" y="${y}" fill="#6f675e" font-size="11" text-anchor="end" dominant-baseline="middle">${formatCompact(tick)}</text>`;
    })
    .join("");

  const area = [
    `M ${xOf(0).toFixed(1)} ${yOf(0).toFixed(1)}`,
    ...series.map((point) => `L ${xOf(point.year).toFixed(1)} ${yOf(point.balance).toFixed(1)}`),
    `L ${xOf(CHART_YEARS).toFixed(1)} ${yOf(0).toFixed(1)} Z`,
  ].join(" ");

  const line = series
    .map((point) => `${xOf(point.year).toFixed(1)},${yOf(point.balance).toFixed(1)}`)
    .join(" ");

  const axisLabels = series
    .map((point) => {
      const milestone = MILESTONES.includes(point.year);
      const fill = milestone ? "#1b5e45" : "#6f675e";
      const weight = milestone ? "700" : "400";
      return `<text x="${xOf(point.year).toFixed(1)}" y="${height - 12}" fill="${fill}" font-size="11" font-weight="${weight}" text-anchor="middle">${point.year}</text>`;
    })
    .join("");

  const markers = series
    .filter((point) => MILESTONES.includes(point.year))
    .map((point) => {
      const x = xOf(point.year);
      const y = yOf(point.balance);
      const labelY = y < pad.t + 16 ? y + 18 : y - 10;
      const anchor = point.year === CHART_YEARS ? "end" : "middle";
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#fffdf8" stroke="#1b5e45" stroke-width="2.5"></circle>
        <text x="${x.toFixed(1)}" y="${labelY.toFixed(1)}" fill="#1b5e45" font-size="11" font-weight="700" text-anchor="${anchor}">${formatCompact(point.balance)}</text>`;
    })
    .join("");

  const ten = series[CHART_YEARS];
  const three = series[3];
  const five = series[5];
  const label = `연말 잔액 곡선. 3년 ${formatWon(three.balance)}, 5년 ${formatWon(five.balance)}, 10년 ${formatWon(ten.balance)}.`;

  chartEl.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}" font-family="Malgun Gothic, Segoe UI, sans-serif">
    ${grid}
    <path d="${area}" fill="#1b5e45" fill-opacity="0.12"></path>
    <polyline points="${line}" fill="none" stroke="#1b5e45" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></polyline>
    ${markers}
    ${axisLabels}
  </svg>`;
}

function clearChart() {
  chartEl.innerHTML = '<p class="chart-empty">조건을 입력하면 곡선이 나타납니다.</p>';
}

function syncChips() {
  for (const group of document.querySelectorAll(".chips")) {
    const input = document.querySelector(`#${group.dataset.target}`);
    const current = Number(input.value);
    for (const button of group.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", Number(button.dataset.value) === current ? "true" : "false");
    }
  }
}

function render() {
  syncChips();
  const inputs = readInputs();
  if (inputs.error) {
    errorEl.hidden = false;
    errorEl.textContent = inputs.error;
    clearCards();
    clearChart();
    return;
  }
  errorEl.hidden = true;
  errorEl.textContent = "";
  renderCards(inputs);
  renderChart(inputs);
}

for (const input of [monthlyInput, rateInput, initialInput]) {
  input.addEventListener("input", render);
}

document.querySelector(".panel").addEventListener("click", (event) => {
  const button = event.target.closest(".chips button");
  if (!button) return;
  const group = button.closest(".chips");
  const input = document.querySelector(`#${group.dataset.target}`);
  input.value = button.dataset.value;
  render();
});

render();
