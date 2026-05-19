const state = {
  trades: [
    {
      asset: "EURUSD",
      direction: "Long",
      pnl: 320,
      entryPrice: 1.0842,
      exitPrice: 1.0874,
      date: "2026-05-03",
      entryLabel: "09:15 AM",
      exitLabel: "11:40 AM",
      durationMinutes: 145,
      durationMode: "automatic",
      emotion: "Focused",
      rating: 4,
      tags: ["Plan followed", "Good exit"],
      reviewNotes: "Waited for confirmation and scaled out cleanly.",
      notes: "London continuation from planned demand."
    },
    {
      asset: "NQ",
      direction: "Short",
      pnl: -140,
      entryPrice: 18840.25,
      exitPrice: 18854.25,
      date: "2026-05-08",
      entryLabel: "02:05 PM",
      exitLabel: "02:43 PM",
      durationMinutes: 38,
      durationMode: "manual",
      emotion: "Frustrated",
      rating: 2,
      tags: ["Late entry", "Overtraded"],
      reviewNotes: "Entered after the clean move and chased risk.",
      notes: "Late entry after first target was gone."
    },
    {
      asset: "BTCUSD",
      direction: "Long",
      pnl: 480,
      entryPrice: 67320,
      exitPrice: 67800,
      date: "2026-05-19",
      entryLabel: "07:20 AM",
      exitLabel: "11:40 AM",
      durationMinutes: 260,
      durationMode: "automatic",
      emotion: "Calm",
      rating: 5,
      tags: ["Plan followed", "Good exit"],
      reviewNotes: "Best trade came from patience before the retest.",
      notes: "Clean breakout retest."
    }
  ],
  period: "weekly",
  durationMode: "automatic",
  currentRating: 3
};

const pages = document.querySelectorAll(".page");
const navItems = document.querySelectorAll(".nav-item");
const pageTitle = document.querySelector("#page-title");
const tradeList = document.querySelector("#trade-list");
const calendar = document.querySelector("#calendar");
const calendarNote = document.querySelector("#calendar-note");
const syncLog = document.querySelector("#sync-log");
const durationPreview = document.querySelector("#duration-preview");
const dayDetail = document.querySelector("#day-detail");
const reviewMetrics = document.querySelector("#review-metrics");
const mindsetList = document.querySelector("#mindset-list");
const chartPreview = document.querySelector("#chart-preview");
const storageKey = "trading-journal-trades";

function money(value) {
  return `${value < 0 ? "-" : ""}$${Math.abs(value).toLocaleString()}`;
}

function tradingViewSymbol(rawSymbol) {
  const symbol = rawSymbol.trim().toUpperCase();
  const aliases = {
    EURUSD: "FX:EURUSD",
    GBPUSD: "FX:GBPUSD",
    USDJPY: "FX:USDJPY",
    XAUUSD: "OANDA:XAUUSD",
    BTCUSD: "BITSTAMP:BTCUSD",
    ETHUSD: "BITSTAMP:ETHUSD",
    NQ: "CME_MINI:NQ1!",
    ES: "CME_MINI:ES1!",
    AAPL: "NASDAQ:AAPL",
    TSLA: "NASDAQ:TSLA"
  };

  if (!symbol) {
    return "FX:EURUSD";
  }

  return aliases[symbol] || symbol;
}

function renderTradingViewChart() {
  const symbol = tradingViewSymbol(document.querySelector("#chart-symbol").value || document.querySelector("#asset").value);
  const interval = document.querySelector("#chart-interval").value;
  document.querySelector("#chart-symbol").value = symbol;
  chartPreview.classList.add("captured");
  chartPreview.innerHTML = "";

  const container = document.createElement("div");
  container.className = "tradingview-widget-container";
  const widget = document.createElement("div");
  widget.className = "tradingview-widget-container__widget";
  container.appendChild(widget);

  const copyright = document.createElement("div");
  copyright.className = "tradingview-widget-copyright";
  copyright.innerHTML = '<a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">Track all markets on TradingView</a>';
  container.appendChild(copyright);

  const script = document.createElement("script");
  script.type = "text/javascript";
  script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
  script.async = true;
  script.textContent = JSON.stringify({
    autosize: true,
    symbol,
    interval,
    timezone: "Etc/UTC",
    theme: "dark",
    style: "1",
    locale: "en",
    allow_symbol_change: true,
    calendar: false,
    support_host: "https://www.tradingview.com"
  });

  container.appendChild(script);
  chartPreview.appendChild(container);
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function fillTimeSelectors() {
  ["entry-hour", "exit-hour"].forEach((id) => {
    const select = document.querySelector(`#${id}`);
    select.innerHTML = "";
    for (let hour = 1; hour <= 12; hour += 1) {
      select.add(new Option(String(hour), String(hour)));
    }
  });

  ["entry-minute", "exit-minute"].forEach((id) => {
    const select = document.querySelector(`#${id}`);
    select.innerHTML = "";
    for (let minute = 0; minute < 60; minute += 1) {
      select.add(new Option(pad(minute), String(minute)));
    }
  });
}

function timeToMinutes(hour, minute, ampm) {
  const normalizedHour = Number(hour) % 12;
  const hour24 = ampm === "PM" ? normalizedHour + 12 : normalizedHour;
  return hour24 * 60 + Number(minute);
}

function buildDateTime(prefix) {
  const date = document.querySelector(`#${prefix}-date`).value;
  const hour = document.querySelector(`#${prefix}-hour`).value;
  const minute = document.querySelector(`#${prefix}-minute`).value;
  const ampm = document.querySelector(`#${prefix}-ampm`).value;

  if (!date || !hour || minute === "" || !ampm) {
    return null;
  }

  return {
    date,
    label: `${pad(hour)}:${pad(minute)} ${ampm}`,
    value: new Date(`${date}T00:00:00`).getTime() + timeToMinutes(hour, minute, ampm) * 60000
  };
}

function parseClock(rawTime) {
  const match = rawTime.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/i);
  if (!match) {
    return null;
  }

  return {
    hour: String(Math.min(12, Math.max(1, Number(match[1])))),
    minute: String(Math.min(59, Math.max(0, Number(match[2] || 0)))),
    ampm: match[3].toUpperCase()
  };
}

function setClock(prefix, value) {
  if (!value) {
    return;
  }

  document.querySelector(`#${prefix}-hour`).value = value.hour;
  document.querySelector(`#${prefix}-minute`).value = value.minute;
  document.querySelector(`#${prefix}-ampm`).value = value.ampm;
}

function setRating(value) {
  state.currentRating = Math.min(5, Math.max(1, Number(value) || 3));
  document.querySelectorAll("[data-rating]").forEach((ratingButton) => {
    ratingButton.classList.toggle("active", Number(ratingButton.dataset.rating) <= state.currentRating);
  });
}

function checkedTagsFromText(text) {
  const lower = text.toLowerCase();
  const tagMap = {
    "Plan followed": ["plan followed", "followed plan", "discipline"],
    "Late entry": ["late entry", "chased"],
    "Good exit": ["good exit", "clean exit", "target hit"],
    Overtraded: ["overtrade", "overtraded"],
    "News risk": ["news", "cpi", "fomc", "nfp"],
    "Revenge trade": ["revenge"]
  };

  return Object.keys(tagMap)
    .filter((tag) => tagMap[tag].some((phrase) => lower.includes(phrase)));
}

function parseAlertText(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const symbolMatch = clean.match(/\b([A-Z]{2,6}(?:USD)?|[A-Z]+:[A-Z0-9!._-]+)\b/i);
  const directionMatch = clean.match(/\b(long|short|buy|sell)\b/i);
  const pnlMatch = clean.match(/\b(?:pnl|profit|loss|result)\s*[:=]?\s*(-?\$?\d+(?:,\d{3})*(?:\.\d+)?)/i);
  const openMatch = clean.match(/\b(?:open|opened|entry|entered|buy|bought|sell|sold)(?:\s+price|\s+at|:|=)?\s*\$?(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  const closeMatch = clean.match(/\b(?:close|closed|exit|exited)(?:\s+price|\s+at|:|=)?\s*\$?(\d+(?:,\d{3})*(?:\.\d+)?)/i);
  const dateMatches = clean.match(/\b20\d{2}-\d{2}-\d{2}\b/g) || [];
  const timeMatches = clean.match(/\b\d{1,2}(?::\d{2})?\s*(?:AM|PM)\b/gi) || [];
  const ratingMatch = clean.match(/\b(?:rating|review)\s*[:=]?\s*([1-5])\b/i);
  const emotionMatch = clean.match(/\b(focused|calm|confident|hesitant|frustrated|impulsive)\b/i);

  return {
    symbol: symbolMatch ? symbolMatch[1].toUpperCase() : "",
    direction: directionMatch && /short|sell/i.test(directionMatch[1]) ? "Short" : "Long",
    pnl: pnlMatch ? Number(pnlMatch[1].replace(/[$,]/g, "")) : null,
    entryPrice: openMatch ? Number(openMatch[1].replace(/,/g, "")) : null,
    exitPrice: closeMatch ? Number(closeMatch[1].replace(/,/g, "")) : null,
    entryDate: dateMatches[0] || "",
    exitDate: dateMatches[1] || dateMatches[0] || "",
    entryTime: timeMatches[0] ? parseClock(timeMatches[0]) : null,
    exitTime: timeMatches[1] ? parseClock(timeMatches[1]) : null,
    emotion: emotionMatch ? emotionMatch[1][0].toUpperCase() + emotionMatch[1].slice(1).toLowerCase() : "",
    rating: ratingMatch ? Number(ratingMatch[1]) : null,
    tags: checkedTagsFromText(clean)
  };
}

function applyParsedAlert(parsed) {
  if (parsed.symbol) {
    document.querySelector("#asset").value = parsed.symbol.includes(":") ? parsed.symbol.split(":").pop() : parsed.symbol;
    document.querySelector("#chart-symbol").value = tradingViewSymbol(parsed.symbol);
  }
  document.querySelector("#direction").value = parsed.direction;
  if (parsed.pnl !== null) {
    document.querySelector("#pnl").value = parsed.pnl;
  }
  if (parsed.entryPrice !== null) {
    document.querySelector("#entry-price").value = parsed.entryPrice;
  }
  if (parsed.exitPrice !== null) {
    document.querySelector("#exit-price").value = parsed.exitPrice;
  }
  if (parsed.entryDate) {
    document.querySelector("#entry-date").value = parsed.entryDate;
  }
  if (parsed.exitDate) {
    document.querySelector("#exit-date").value = parsed.exitDate;
  }
  setClock("entry", parsed.entryTime);
  setClock("exit", parsed.exitTime);
  if (parsed.emotion) {
    document.querySelector("#emotion").value = parsed.emotion;
  }
  if (parsed.rating) {
    setRating(parsed.rating);
  }
  document.querySelectorAll("input[name='trade-tags']").forEach((input) => {
    input.checked = parsed.tags.includes(input.value);
  });
  document.querySelector("#review-notes").value = document.querySelector("#alert-source").value.trim();
  setDurationMode("automatic");
  updateDurationPreview();
  renderTradingViewChart();
}

function formatDuration(totalMinutes) {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {
    return "Duration not set";
  }

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  const parts = [];

  if (days) {
    parts.push(`${days}d`);
  }
  if (hours) {
    parts.push(`${hours}h`);
  }
  if (minutes || parts.length === 0) {
    parts.push(`${minutes}m`);
  }

  return parts.join(" ");
}

function timeLabelToClock(label) {
  const parsed = parseClock(label || "");
  return parsed || { hour: "9", minute: "0", ampm: "AM" };
}

function durationFromLabels(date, entryLabel, exitLabel) {
  const entryClock = timeLabelToClock(entryLabel);
  const exitClock = timeLabelToClock(exitLabel);
  const entry = new Date(`${date}T00:00:00`).getTime() + timeToMinutes(entryClock.hour, entryClock.minute, entryClock.ampm) * 60000;
  const exit = new Date(`${date}T00:00:00`).getTime() + timeToMinutes(exitClock.hour, exitClock.minute, exitClock.ampm) * 60000;
  const minutes = Math.round((exit - entry) / 60000);
  return minutes > 0 ? minutes : null;
}

function calculateAutomaticDuration() {
  const entry = buildDateTime("entry");
  const exit = buildDateTime("exit");

  if (!entry || !exit) {
    return null;
  }

  const minutes = Math.round((exit.value - entry.value) / 60000);

  return minutes > 0 ? minutes : null;
}

function calculateManualDuration() {
  const hours = Number(document.querySelector("#manual-hours").value || 0);
  const minutes = Number(document.querySelector("#manual-minutes").value || 0);
  return Math.max(0, Math.round(hours * 60 + minutes));
}

function getCurrentDuration() {
  return state.durationMode === "automatic" ? calculateAutomaticDuration() : calculateManualDuration();
}

function updateDurationPreview() {
  const duration = getCurrentDuration();

  if (state.durationMode === "automatic" && !duration) {
    durationPreview.textContent = "Duration will be calculated when entry and exit times are set.";
    return;
  }

  durationPreview.textContent = `Time in trade: ${formatDuration(duration)}.`;
}

function setDurationMode(mode) {
  state.durationMode = mode;
  document.querySelector("#automatic-duration-fields").classList.toggle("hidden", mode !== "automatic");
  document.querySelector("#manual-duration-fields").classList.toggle("hidden", mode !== "manual");
  document.querySelectorAll("[data-duration-mode]").forEach((button) => {
    button.classList.toggle("active", button.dataset.durationMode === mode);
  });
  updateDurationPreview();
}

function updateSummary() {
  const total = state.trades.reduce((sum, trade) => sum + trade.pnl, 0);
  const wins = state.trades.filter((trade) => trade.pnl > 0).length;
  const winRate = state.trades.length ? Math.round((wins / state.trades.length) * 100) : 0;
  const drawdown = Number(document.querySelector("#drawdown").value || 0);

  document.querySelector("#net-pnl").textContent = money(total);
  document.querySelector("#win-rate").textContent = `${winRate}%`;
  document.querySelector("#risk-used").textContent = `${Math.min(100, drawdown * 14).toFixed(0)}%`;
}

function updatePlanSummary() {
  const target = Number(document.querySelector("#goal-target").value || 0);
  const trades = Number(document.querySelector("#goal-trades").value || 0);
  const rr = Number(document.querySelector("#risk-reward").value || 0);
  const drawdown = Number(document.querySelector("#drawdown").value || 0);
  const riskMeter = document.querySelector("#risk-meter");

  riskMeter.style.width = `${Math.min(100, drawdown * 14)}%`;
  document.querySelector("#plan-summary").textContent =
    `Target ${money(target)} with up to ${trades} trades per day, minimum ${rr}:1 R/R, and ${drawdown}% max daily drawdown.`;
  updateSummary();
}

function showPage(pageId) {
  pages.forEach((page) => page.classList.toggle("active", page.id === pageId));
  navItems.forEach((item) => item.classList.toggle("active", item.dataset.page === pageId));
  pageTitle.textContent = pageId[0].toUpperCase() + pageId.slice(1);
}

function renderTrades() {
  tradeList.innerHTML = "";
  state.trades.forEach((trade) => {
    const row = document.createElement("div");
    row.className = "trade-row";
    const tags = trade.tags && trade.tags.length ? trade.tags.map((tag) => `<span class="chip">${tag}</span>`).join("") : "";
    row.innerHTML = `
      <div>
        <strong>${trade.asset} - ${trade.direction}</strong>
        <span>Open ${trade.entryPrice || "n/a"} - Close ${trade.exitPrice || "n/a"}</span>
        <span>${trade.date || "No date"} - ${trade.entryLabel || "Entry"} to ${trade.exitLabel || "Exit"}</span>
        <span>${formatDuration(trade.durationMinutes)} - ${trade.durationMode === "automatic" ? "auto" : "manual"} timing</span>
        <span>Feeling: ${trade.emotion || "Not logged"} - Review: ${trade.rating || 0}/5</span>
        <span>${trade.notes || "No notes added."}</span>
        ${tags ? `<div class="chip-row">${tags}</div>` : ""}
      </div>
      <strong class="${trade.pnl >= 0 ? "pnl-profit" : "pnl-loss"}">${money(trade.pnl)}</strong>
    `;
    tradeList.prepend(row);
  });
  updateSummary();
}

function renderCalendar() {
  const pnlSeed = [120, -80, 0, 260, -45, 390, 110, -150, 75, 0, 440, -95, 210, 60, -120, 180, 0, 95, 310, -70, 145, 0, 260, -40, 220, 130, -200, 90];
  calendar.innerHTML = "";
  pnlSeed.forEach((pnl, index) => {
    const day = index + 1;
    const dateKey = `2026-05-${pad(day)}`;
    const dayTrades = state.trades.filter((trade) => trade.date === dateKey);
    const dayPnl = dayTrades.length ? dayTrades.reduce((sum, trade) => sum + trade.pnl, 0) : pnl;
    const button = document.createElement("button");
    button.className = `day ${dayPnl > 0 ? "profit" : dayPnl < 0 ? "loss" : ""}`;
    button.textContent = day;
    button.addEventListener("click", () => {
      renderDayDetail(dateKey, dayPnl, dayTrades);
    });
    calendar.appendChild(button);
  });
}

function renderDayDetail(dateKey, pnl, trades) {
  const dayNumber = Number(dateKey.slice(-2));
  calendarNote.textContent = `May ${dayNumber}: ${pnl === 0 ? "No closed PnL" : money(pnl)}.`;

  if (!trades.length) {
    dayDetail.innerHTML = `<div class="detail-trade"><small>No journal entries</small><strong>Add trades for May ${dayNumber} to review this day.</strong></div>`;
    return;
  }

  dayDetail.innerHTML = trades.map((trade) => `
    <div class="detail-trade">
      <small>${trade.entryLabel || "Entry"} to ${trade.exitLabel || "Exit"} - ${formatDuration(trade.durationMinutes)}</small>
      <strong>${trade.asset} ${trade.direction} - ${money(trade.pnl)}</strong>
      <span class="muted">Open ${trade.entryPrice || "n/a"} - Close ${trade.exitPrice || "n/a"}</span>
      <div class="chip-row">
        <span class="chip">${trade.emotion || "No emotion"}</span>
        <span class="chip">${trade.rating || 0}/5 review</span>
        ${(trade.tags || []).map((tag) => `<span class="chip">${tag}</span>`).join("")}
      </div>
      <p class="muted">${trade.reviewNotes || trade.notes || "No review notes."}</p>
    </div>
  `).join("");
}

function renderBars() {
  const data = {
    weekly: [220, -90, 340, 120, -45, 480, 160],
    monthly: [900, 620, -240, 1140, 780, -120, 1320],
    yearly: [4200, 3800, -900, 5200, 6100, 4700, 7300]
  };
  const labels = state.period === "weekly"
    ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    : state.period === "monthly"
      ? ["W1", "W2", "W3", "W4", "W5", "W6", "W7"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul"];

  const values = data[state.period];
  const max = Math.max(...values.map((value) => Math.abs(value)));
  const bars = document.querySelector("#pnl-bars");
  document.querySelector("#review-title").textContent =
    `${state.period[0].toUpperCase() + state.period.slice(1)} Review`;
  bars.innerHTML = "";

  values.forEach((value, index) => {
    const bar = document.createElement("div");
    bar.className = `bar ${value < 0 ? "loss" : ""}`;
    bar.innerHTML = `
      <span style="height:${Math.max(12, Math.abs(value / max) * 180)}px"></span>
      <strong>${labels[index]}</strong>
      <small>${money(value)}</small>
    `;
    bars.appendChild(bar);
  });
  renderReviewDetails(values);
  renderMindsetMonitor();
}

function mostCommon(items) {
  if (!items.length) {
    return "None logged";
  }

  const counts = items.reduce((acc, item) => {
    acc[item] = (acc[item] || 0) + 1;
    return acc;
  }, {});
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

function renderReviewDetails(values) {
  const periodPnl = values.reduce((sum, value) => sum + value, 0);
  const avgDuration = state.trades.length
    ? Math.round(state.trades.reduce((sum, trade) => sum + (trade.durationMinutes || 0), 0) / state.trades.length)
    : 0;
  const avgRating = state.trades.length
    ? (state.trades.reduce((sum, trade) => sum + (trade.rating || 0), 0) / state.trades.length).toFixed(1)
    : "0.0";
  const topTag = mostCommon(state.trades.flatMap((trade) => trade.tags || []));
  const bestTrade = state.trades.reduce((best, trade) => trade.pnl > best.pnl ? trade : best, state.trades[0]);
  const worstTrade = state.trades.reduce((worst, trade) => trade.pnl < worst.pnl ? trade : worst, state.trades[0]);

  reviewMetrics.innerHTML = `
    <div class="metric-card"><small>${state.period} PnL</small><strong>${money(periodPnl)}</strong></div>
    <div class="metric-card"><small>Average time in trade</small><strong>${formatDuration(avgDuration)}</strong></div>
    <div class="metric-card"><small>Average review rating</small><strong>${avgRating}/5</strong></div>
    <div class="metric-card"><small>Most common factor</small><strong>${topTag}</strong></div>
    <div class="metric-card"><small>Best trade</small><strong>${bestTrade.asset} ${money(bestTrade.pnl)}</strong></div>
    <div class="metric-card"><small>Worst trade</small><strong>${worstTrade.asset} ${money(worstTrade.pnl)}</strong></div>
  `;
}

function renderMindsetMonitor() {
  const emotions = [...new Set(state.trades.map((trade) => trade.emotion).filter(Boolean))];
  mindsetList.innerHTML = emotions.map((emotion) => {
    const trades = state.trades.filter((trade) => trade.emotion === emotion);
    const pnl = trades.reduce((sum, trade) => sum + trade.pnl, 0);
    const avgRating = (trades.reduce((sum, trade) => sum + (trade.rating || 0), 0) / trades.length).toFixed(1);
    return `
      <div class="mindset-item">
        <small>${trades.length} trade${trades.length === 1 ? "" : "s"}</small>
        <strong>${emotion}: ${money(pnl)}</strong>
        <span class="muted">Average review ${avgRating}/5</span>
      </div>
    `;
  }).join("");
}

function addSyncLog(message) {
  const item = document.createElement("div");
  item.textContent = `${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} - ${message}`;
  syncLog.prepend(item);
}

function updateSyncStatus(source, importedCount, syncState = "Live") {
  document.querySelector("#sync-state").textContent = syncState;
  document.querySelector("#connected-source").textContent = source || "Local journal";
  document.querySelector("#imported-count").textContent = String(importedCount || 0);
  document.querySelector("#last-sync").textContent = new Date().toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function parseCsvLine(line) {
  const values = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      values.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  values.push(current.trim());
  return values;
}

function tradeSignature(trade) {
  return [
    trade.asset,
    trade.direction,
    trade.date,
    trade.entryLabel,
    trade.exitLabel,
    trade.entryPrice,
    trade.exitPrice
  ].join("|").toLowerCase();
}

function parseCsvTrades(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) {
    return [];
  }

  const firstLine = parseCsvLine(lines[0]).map((value) => value.toLowerCase());
  const hasHeader = firstLine.some((value) => ["symbol", "asset", "direction", "pnl"].includes(value));
  const headers = hasHeader
    ? firstLine
    : ["symbol", "direction", "entryprice", "exitprice", "pnl", "date", "entrytime", "exittime"];
  const rows = hasHeader ? lines.slice(1) : lines;

  return rows.map((line) => {
    const values = parseCsvLine(line);
    const row = headers.reduce((acc, header, index) => {
      acc[header.replace(/\s+/g, "").toLowerCase()] = values[index] || "";
      return acc;
    }, {});
    const asset = (row.symbol || row.asset || "").toUpperCase();
    const direction = /short|sell/i.test(row.direction || row.side || "") ? "Short" : "Long";
    const date = row.date || row.entrydate || "2026-05-19";
    const entryLabel = row.entrytime || row.entry || "09:00 AM";
    const exitLabel = row.exittime || row.exit || "10:00 AM";
    return {
      asset,
      direction,
      pnl: Number((row.pnl || row.profit || row.result || 0).replace(/[$,]/g, "")),
      entryPrice: Number((row.entryprice || row.openprice || row.open || 0).replace(/[$,]/g, "")) || null,
      exitPrice: Number((row.exitprice || row.closeprice || row.close || 0).replace(/[$,]/g, "")) || null,
      date,
      entryLabel,
      exitLabel,
      durationMinutes: durationFromLabels(date, entryLabel, exitLabel),
      durationMode: "automatic",
      emotion: row.emotion || "Focused",
      rating: Number(row.rating || 3),
      tags: row.tags ? row.tags.split(/[;|]/).map((tag) => tag.trim()).filter(Boolean) : ["Broker import"],
      reviewNotes: row.reviewnotes || `Imported from ${document.querySelector("#broker-name").value || "broker export"}.`,
      notes: row.notes || "Imported account trade."
    };
  }).filter((trade) => trade.asset);
}

function normalizeImportedTrade(rawTrade) {
  const asset = (rawTrade.symbol || rawTrade.asset || "").toUpperCase();
  const direction = /short|sell/i.test(rawTrade.direction || rawTrade.side || rawTrade.type || "") ? "Short" : "Long";
  const date = rawTrade.date || rawTrade.entryDate || rawTrade.openDate || "2026-05-19";
  const entryLabel = rawTrade.entryTime || rawTrade.openTime || rawTrade.entryLabel || "09:00 AM";
  const exitLabel = rawTrade.exitTime || rawTrade.closeTime || rawTrade.exitLabel || "10:00 AM";

  return {
    asset,
    direction,
    pnl: Number(rawTrade.pnl || rawTrade.profit || rawTrade.result || 0),
    entryPrice: Number(rawTrade.entryPrice || rawTrade.openPrice || rawTrade.open || 0) || null,
    exitPrice: Number(rawTrade.exitPrice || rawTrade.closePrice || rawTrade.close || 0) || null,
    date,
    entryLabel,
    exitLabel,
    durationMinutes: Number(rawTrade.durationMinutes) || durationFromLabels(date, entryLabel, exitLabel),
    durationMode: "automatic",
    emotion: rawTrade.emotion || "Focused",
    rating: Number(rawTrade.rating || 3),
    tags: rawTrade.tags || ["MT5 sync"],
    reviewNotes: rawTrade.reviewNotes || "Synced from MT5 account.",
    notes: rawTrade.notes || "Automatic MT5 journal entry."
  };
}

function mergeImportedTrades(importedTrades, source) {
  const existing = new Set(state.trades.map(tradeSignature));
  const freshTrades = importedTrades.filter((trade) => trade.asset && !existing.has(tradeSignature(trade)));
  state.trades.push(...freshTrades);
  refreshAllViews();
  updateSyncStatus(source, freshTrades.length);
  return freshTrades.length;
}

function refreshAllViews() {
  renderTrades();
  renderCalendar();
  renderBars();
  updateSummary();
}

navItems.forEach((item) => {
  item.addEventListener("click", () => showPage(item.dataset.page));
});

document.querySelectorAll("#goal-target, #goal-trades, #risk-reward, #drawdown").forEach((input) => {
  input.addEventListener("input", updatePlanSummary);
});

document.querySelector("#reset-plan").addEventListener("click", () => {
  document.querySelector("#goal-target").value = 2500;
  document.querySelector("#goal-trades").value = 4;
  document.querySelector("#risk-reward").value = 2;
  document.querySelector("#drawdown").value = 3;
  document.querySelector("#goal-note").value = "Only take A+ setups near planned levels.";
  updatePlanSummary();
});

document.querySelectorAll(".segmented button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".segmented button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    state.period = button.dataset.period;
    renderBars();
  });
});

document.querySelectorAll("[data-duration-mode]").forEach((button) => {
  button.addEventListener("click", () => setDurationMode(button.dataset.durationMode));
});

document.querySelectorAll("#entry-date, #entry-hour, #entry-minute, #entry-ampm, #exit-date, #exit-hour, #exit-minute, #exit-ampm, #manual-hours, #manual-minutes").forEach((input) => {
  input.addEventListener("input", updateDurationPreview);
  input.addEventListener("change", updateDurationPreview);
});

document.querySelector("#asset").addEventListener("input", () => {
  const asset = document.querySelector("#asset").value.trim();
  if (asset) {
    document.querySelector("#chart-symbol").value = tradingViewSymbol(asset);
  }
});

document.querySelector("#chart-symbol").addEventListener("change", renderTradingViewChart);
document.querySelector("#chart-interval").addEventListener("change", renderTradingViewChart);

document.querySelector("#parse-alert").addEventListener("click", () => {
  const text = document.querySelector("#alert-source").value.trim();
  const status = document.querySelector("#autofill-status");

  if (!text) {
    status.textContent = "Paste a TradingView or broker alert first.";
    return;
  }

  const parsed = parseAlertText(text);
  applyParsedAlert(parsed);
  status.textContent = "Auto-filled the journal. Review and edit anything before saving.";
});

document.querySelectorAll("[data-rating]").forEach((button) => {
  button.addEventListener("click", () => {
    setRating(button.dataset.rating);
  });
});

document.querySelector("#trade-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const entry = buildDateTime("entry");
  const exit = buildDateTime("exit");
  const selectedTags = [...document.querySelectorAll("input[name='trade-tags']:checked")].map((input) => input.value);
  state.trades.push({
    asset: document.querySelector("#asset").value.trim().toUpperCase(),
    direction: document.querySelector("#direction").value,
    pnl: Number(document.querySelector("#pnl").value),
    entryPrice: Number(document.querySelector("#entry-price").value) || null,
    exitPrice: Number(document.querySelector("#exit-price").value) || null,
    date: entry ? entry.date : exit ? exit.date : "2026-05-19",
    entryLabel: entry ? entry.label : "Manual entry",
    exitLabel: exit ? exit.label : "Manual exit",
    durationMinutes: getCurrentDuration(),
    durationMode: state.durationMode,
    emotion: document.querySelector("#emotion").value,
    rating: state.currentRating,
    tags: selectedTags,
    reviewNotes: document.querySelector("#review-notes").value.trim(),
    notes: document.querySelector("#notes").value.trim()
  });
  event.currentTarget.reset();
  document.querySelector("#manual-hours").value = 0;
  document.querySelector("#manual-minutes").value = 0;
  document.querySelector("#alert-source").value = "";
  document.querySelector("#autofill-status").textContent = "Paste an alert, auto-fill the journal, then edit anything before saving.";
  setRating(3);
  setDurationMode(state.durationMode);
  renderTrades();
  renderCalendar();
  renderBars();
});

document.querySelector("#capture-chart").addEventListener("click", renderTradingViewChart);

document.querySelector("#sync-now").addEventListener("click", () => {
  const broker = document.querySelector("#broker-name").value.trim() || "Manual broker export";
  const account = document.querySelector("#account-label").value.trim() || "Default account";
  updateSyncStatus(`${broker} - ${account}`, 0, "Checked");
  addSyncLog(`Checked ${broker} for ${account}. Paste/export trades to import without premium APIs.`);
});

document.querySelector("#import-csv").addEventListener("click", () => {
  const text = document.querySelector("#csv-import").value.trim();
  const broker = document.querySelector("#broker-name").value.trim() || "CSV export";
  const account = document.querySelector("#account-label").value.trim() || "Default account";

  if (!text) {
    addSyncLog("No CSV data found. Paste a broker export first.");
    return;
  }

  const importedTrades = parseCsvTrades(text);
  const importedCount = mergeImportedTrades(importedTrades, `${broker} - ${account}`);
  addSyncLog(`Imported ${importedCount} new trade${importedCount === 1 ? "" : "s"} from ${broker}.`);
});

document.querySelector("#connect-mt5").addEventListener("click", () => {
  const server = document.querySelector("#mt5-server").value.trim();
  const login = document.querySelector("#mt5-login").value.trim();
  const password = document.querySelector("#mt5-password").value.trim();

  if (!server || !login || !password) {
    addSyncLog("MT5 connection needs Server Name, Account, and Password.");
    return;
  }

  document.querySelector("#broker-name").value = "MT5";
  document.querySelector("#account-label").value = `${server} / ${login}`;
  updateSyncStatus(`MT5 ${server} / ${login}`, 0, "Connected");
  addSyncLog(`Read-only MT5 handshake prepared for ${server} / ${login}. Use investor password only.`);
});

document.querySelector("#sync-mt5").addEventListener("click", async () => {
  const server = document.querySelector("#mt5-server").value.trim();
  const login = document.querySelector("#mt5-login").value.trim();
  const bridgeUrl = document.querySelector("#mt5-bridge-url").value.trim();

  if (!server || !login || !bridgeUrl) {
    addSyncLog("MT5 sync needs Server Name, Account, and Local bridge URL.");
    return;
  }

  try {
    updateSyncStatus(`MT5 ${server} / ${login}`, 0, "Syncing");
    addSyncLog(`Requesting MT5 trades from ${bridgeUrl}.`);
    const response = await fetch(`${bridgeUrl}?server=${encodeURIComponent(server)}&login=${encodeURIComponent(login)}`);
    if (!response.ok) {
      throw new Error(`Bridge returned ${response.status}`);
    }
    const payload = await response.json();
    const rows = Array.isArray(payload) ? payload : payload.trades || [];
    const importedTrades = rows.map(normalizeImportedTrade);
    const importedCount = mergeImportedTrades(importedTrades, `MT5 ${server} / ${login}`);
    updateSyncStatus(`MT5 ${server} / ${login}`, importedCount, "Live");
    addSyncLog(`MT5 synced ${importedCount} new trade${importedCount === 1 ? "" : "s"}.`);
  } catch (error) {
    updateSyncStatus(`MT5 ${server} / ${login}`, 0, "Paused");
    addSyncLog("MT5 bridge is not reachable yet. Run a local MT5 bridge/EA, then try Sync MT5 Trades again.");
  }
});

document.querySelector("#save-local").addEventListener("click", () => {
  localStorage.setItem(storageKey, JSON.stringify(state.trades));
  updateSyncStatus("Browser local backup", state.trades.length, "Saved");
  addSyncLog(`Saved ${state.trades.length} trade${state.trades.length === 1 ? "" : "s"} to local backup.`);
});

document.querySelector("#load-local").addEventListener("click", () => {
  const saved = localStorage.getItem(storageKey);
  if (!saved) {
    addSyncLog("No local backup found.");
    return;
  }

  state.trades = JSON.parse(saved);
  refreshAllViews();
  updateSyncStatus("Browser local backup", state.trades.length, "Loaded");
  addSyncLog(`Loaded ${state.trades.length} trade${state.trades.length === 1 ? "" : "s"} from local backup.`);
});

document.querySelector("#clear-local").addEventListener("click", () => {
  localStorage.removeItem(storageKey);
  updateSyncStatus("Local journal", 0, "Paused");
  addSyncLog("Cleared local backup. Current on-screen trades were not deleted.");
});

fillTimeSelectors();
document.querySelector("#entry-date").value = "2026-05-19";
document.querySelector("#exit-date").value = "2026-05-19";
document.querySelector("#entry-hour").value = "9";
document.querySelector("#entry-minute").value = "0";
document.querySelector("#entry-ampm").value = "AM";
document.querySelector("#exit-hour").value = "10";
document.querySelector("#exit-minute").value = "0";
document.querySelector("#exit-ampm").value = "AM";
renderTrades();
renderCalendar();
renderBars();
updatePlanSummary();
updateDurationPreview();
renderDayDetail("2026-05-19", 480, state.trades.filter((trade) => trade.date === "2026-05-19"));
renderTradingViewChart();
addSyncLog("Local account sync initialized.");
