"use strict";
/* Student OS — Study Planner
   Single-page, no backend, no tracking. All data lives in localStorage. */

const STORAGE_KEY = "student-os-v1";
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const GRADE_LETTERS = {
  "4": "A", "3.7": "A−", "3.3": "B+", "3": "B", "2.7": "B−",
  "2.3": "C+", "2": "C", "1.7": "C−", "1.3": "D+", "1": "D", "0.7": "D−", "0": "F"
};
const STATUS_LABELS = {
  "researching": "Researching",
  "in-progress": "In progress",
  "submitted": "Submitted",
  "won": "Won 🎉",
  "lost": "Not selected"
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function isoDate(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return toISODate(d);
}

function toISODate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

/* Whole days from today (local) until an ISO date string. Negative = past. */
function daysUntil(iso) {
  if (!iso) return null;
  const parts = iso.split("-").map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return null;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

function formatDate(iso) {
  const parts = (iso || "").split("-").map(Number);
  if (parts.length !== 3) return iso || "";
  return new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString(undefined, {
    month: "short", day: "numeric", year: "numeric"
  });
}

function money(n) {
  return "$" + Number(n || 0).toLocaleString(undefined, {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2
  });
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function defaultState() {
  return {
    schedule: [],
    exams: [],
    focus: { date: toISODate(new Date()), minutes: 0, cycles: 0 },
    courses: [],
    priorCredits: "",
    priorGpa: "",
    scholarships: [
      { id: uid(), name: "EXAMPLE — Community Leaders Award", amount: 1000, deadline: isoDate(21), status: "researching", example: true },
      { id: uid(), name: "EXAMPLE — STEM Achievement Scholarship", amount: 2500, deadline: isoDate(45), status: "in-progress", example: true },
      { id: uid(), name: "EXAMPLE — First-Generation Student Grant", amount: 5000, deadline: isoDate(90), status: "researching", example: true }
    ],
    income: [],
    expenses: [],
    assignments: []
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const base = defaultState();
    base.scholarships = []; // don't re-seed examples over saved data
    return Object.assign(base, parsed);
  } catch (e) {
    return defaultState();
  }
}

let state = loadState();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage full/blocked: app still works in-memory */ }
}

const $ = (id) => document.getElementById(id);

/* ---------------- Tabs ---------------- */
document.querySelectorAll(".tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((t) => {
      t.classList.toggle("active", t === tab);
      t.setAttribute("aria-selected", t === tab ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === "panel-" + tab.dataset.tab);
    });
  });
});

$("reset-all").addEventListener("click", () => {
  if (!confirm("Delete ALL Student OS data stored in this browser? This cannot be undone.")) return;
  localStorage.removeItem(STORAGE_KEY);
  state = defaultState();
  state.scholarships = [];
  save();
  stopTimer();
  setTimerMode("focus");
  renderAll();
});

/* ---------------- Study Planner: schedule ---------------- */
function timeToMinutes(t) {
  const parts = (t || "").split(":").map(Number);
  if (parts.length !== 2 || parts.some(isNaN)) return null;
  return parts[0] * 60 + parts[1];
}

function formatTime(t) {
  const mins = timeToMinutes(t);
  if (mins === null) return t;
  let h = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + ":" + String(m).padStart(2, "0") + " " + suffix;
}

function blockHours(b) {
  const start = timeToMinutes(b.start);
  const end = timeToMinutes(b.end);
  if (start === null || end === null || end <= start) return 0;
  return (end - start) / 60;
}

function formatHours(h) {
  if (h === 0) return "0h";
  const rounded = Math.round(h * 10) / 10;
  return (Number.isInteger(rounded) ? rounded : rounded.toFixed(1)) + "h";
}

$("schedule-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const course = $("schedule-course").value.trim();
  const day = $("schedule-day").value;
  const start = $("schedule-start").value;
  const end = $("schedule-end").value;
  const error = $("schedule-error");
  if (!course || !start || !end) return;
  if (timeToMinutes(end) <= timeToMinutes(start)) {
    error.textContent = "⚠️ End time must be after start time.";
    error.hidden = false;
    return;
  }
  error.hidden = true;
  state.schedule.push({ id: uid(), course, day, start, end });
  save();
  $("schedule-course").value = "";
  renderPlanner();
});

function renderSchedule() {
  const grid = $("week-grid");
  const todayName = DAYS[(new Date().getDay() + 6) % 7]; // JS Sun=0 -> Mon-first
  grid.innerHTML = DAYS.map((day) => {
    const blocks = state.schedule
      .filter((b) => b.day === day)
      .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    const inner = blocks.length
      ? blocks.map((b) =>
          '<div class="block"><div class="block-course">' + esc(b.course) + "</div>" +
          '<div class="block-time">' + formatTime(b.start) + " – " + formatTime(b.end) +
          " · " + formatHours(blockHours(b)) + "</div>" +
          '<button class="icon-btn" type="button" data-delete-schedule="' + b.id +
          '" aria-label="Delete ' + esc(b.course) + ' block">✕</button></div>'
        ).join("")
      : '<div class="day-empty">—</div>';
    return '<div class="day-col' + (day === todayName ? " today" : "") + '"><h3>' +
      day.slice(0, 3) + (day === todayName ? " · today" : "") + "</h3>" + inner + "</div>";
  }).join("");
  $("schedule-empty").hidden = state.schedule.length > 0;

  grid.querySelectorAll("[data-delete-schedule]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.schedule = state.schedule.filter((b) => b.id !== btn.dataset.deleteSchedule);
      save();
      renderPlanner();
    });
  });
}

function renderCourseHours() {
  const totals = new Map();
  state.schedule.forEach((b) => {
    totals.set(b.course, (totals.get(b.course) || 0) + blockHours(b));
  });
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1]);
  const max = rows.length ? rows[0][1] : 0;
  $("course-hours").innerHTML = rows.map(([course, hours]) =>
    '<div class="hours-row"><div class="hours-head"><span class="hours-name">' + esc(course) +
    '</span><span class="hours-value">' + formatHours(hours) + " / week</span></div>" +
    '<div class="hours-bar"><div class="hours-fill" style="width:' +
    (max ? Math.max(4, (hours / max) * 100) : 0) + '%"></div></div></div>'
  ).join("");
  $("course-hours-empty").hidden = rows.length > 0;
  const total = rows.reduce((sum, [, h]) => sum + h, 0);
  $("planner-week-hours").textContent = formatHours(total);
}

/* ---------------- Study Planner: exams ---------------- */
$("exam-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("exam-name").value.trim();
  const date = $("exam-date").value;
  if (!name || !date) return;
  state.exams.push({ id: uid(), name, date });
  save();
  e.target.reset();
  renderPlanner();
});

function countdownPill(days, doneLabel) {
  if (days === null) return "";
  if (days < 0) return '<span class="pill urgent">' + Math.abs(days) + "d ago</span>";
  if (days === 0) return '<span class="pill urgent">' + (doneLabel || "Today!") + "</span>";
  if (days === 1) return '<span class="pill urgent">Tomorrow</span>';
  if (days <= 7) return '<span class="pill soon">' + days + " days left</span>";
  if (days <= 30) return '<span class="pill">' + days + " days left</span>";
  return '<span class="pill ok">' + days + " days left</span>";
}

function renderExams() {
  const exams = [...state.exams].sort((a, b) => a.date.localeCompare(b.date));
  $("exam-list").innerHTML = exams.map((exam) => {
    const days = daysUntil(exam.date);
    return '<li class="' + (days !== null && days < 0 ? "overdue" : "") + '">' +
      '<div class="item-main"><div class="item-title">' + esc(exam.name) + "</div>" +
      '<div class="item-sub">' + formatDate(exam.date) + "</div></div>" +
      countdownPill(days, "Exam today!") +
      '<button class="icon-btn" type="button" data-delete-exam="' + exam.id +
      '" aria-label="Delete ' + esc(exam.name) + '">✕</button></li>';
  }).join("");
  $("exam-empty").hidden = exams.length > 0;

  $("exam-list").querySelectorAll("[data-delete-exam]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.exams = state.exams.filter((x) => x.id !== btn.dataset.deleteExam);
      save();
      renderPlanner();
    });
  });

  const upcoming = exams.find((x) => daysUntil(x.date) >= 0);
  if (upcoming) {
    const days = daysUntil(upcoming.date);
    $("planner-next-exam").textContent =
      days === 0 ? "Today!" : days === 1 ? "Tomorrow" : days + " days";
    $("planner-next-exam-name").textContent = upcoming.name + " · " + formatDate(upcoming.date);
  } else {
    $("planner-next-exam").textContent = "—";
    $("planner-next-exam-name").textContent = exams.length ? "all exams passed 🎉" : "add an exam below";
  }
}

/* ---------------- Study Planner: Pomodoro ---------------- */
const POMODORO = { focus: 25 * 60, break: 5 * 60 };
let timer = { mode: "focus", remaining: POMODORO.focus, running: false, endAt: null, intervalId: null };

function ensureFocusToday() {
  const today = toISODate(new Date());
  if (state.focus.date !== today) {
    state.focus = { date: today, minutes: 0, cycles: 0 };
    save();
  }
}

function renderTimer() {
  const m = Math.floor(timer.remaining / 60);
  const s = timer.remaining % 60;
  const display = $("timer-display");
  display.textContent = String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  display.classList.toggle("break", timer.mode === "break");
  document.title = timer.running
    ? display.textContent + (timer.mode === "focus" ? " · Focus" : " · Break") + " — Student OS"
    : "Student OS — Study Planner";
  $("mode-focus").classList.toggle("active", timer.mode === "focus");
  $("mode-break").classList.toggle("active", timer.mode === "break");
  $("timer-toggle").textContent = timer.running
    ? "⏸ Pause"
    : (timer.remaining < POMODORO[timer.mode] ? "▶ Resume" : "▶ Start " + timer.mode);
  ensureFocusToday();
  $("planner-focus-today").textContent =
    state.focus.minutes >= 60
      ? formatHours(state.focus.minutes / 60)
      : state.focus.minutes + "m";
  $("planner-cycles").textContent =
    state.focus.cycles + " Pomodoro cycle" + (state.focus.cycles === 1 ? "" : "s") + " completed today";
}

function stopTimer() {
  timer.running = false;
  timer.endAt = null;
  if (timer.intervalId) clearInterval(timer.intervalId);
  timer.intervalId = null;
}

function setTimerMode(mode) {
  stopTimer();
  timer.mode = mode;
  timer.remaining = POMODORO[mode];
  $("timer-status").textContent = mode === "focus"
    ? "25 minutes of focus, then a 5-minute break. One course, phone away."
    : "5-minute break. Stand up, water, look at something far away.";
  renderTimer();
}

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.start(); osc.stop(ctx.currentTime + 0.6);
  } catch (e) { /* audio unavailable: visual cue still shows */ }
}

function timerFinished() {
  const finishedMode = timer.mode;
  stopTimer();
  beep();
  if (finishedMode === "focus") {
    ensureFocusToday();
    state.focus.minutes += 25;
    state.focus.cycles += 1;
    save();
    const course = $("timer-course").value.trim();
    $("timer-status").textContent =
      "✅ Focus complete" + (course ? " — " + course : "") + "! Take your 5-minute break.";
    setTimerMode("break");
    $("timer-status").textContent =
      "✅ Focus complete" + (course ? " — " + course : "") + "! Press start for your 5-minute break.";
  } else {
    setTimerMode("focus");
    $("timer-status").textContent = "Break over — ready for the next 25?";
  }
  renderTimer();
}

$("timer-toggle").addEventListener("click", () => {
  if (timer.running) {
    timer.remaining = Math.max(0, Math.round((timer.endAt - Date.now()) / 1000));
    stopTimer();
    renderTimer();
    return;
  }
  timer.running = true;
  timer.endAt = Date.now() + timer.remaining * 1000;
  timer.intervalId = setInterval(() => {
    timer.remaining = Math.max(0, Math.round((timer.endAt - Date.now()) / 1000));
    renderTimer();
    if (timer.remaining <= 0) timerFinished();
  }, 250);
  renderTimer();
});

$("timer-reset").addEventListener("click", () => setTimerMode(timer.mode));
$("mode-focus").addEventListener("click", () => setTimerMode("focus"));
$("mode-break").addEventListener("click", () => setTimerMode("break"));

function renderPlanner() {
  renderSchedule();
  renderCourseHours();
  renderExams();
  renderTimer();
}

/* ---------------- GPA ---------------- */
$("course-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("course-name").value.trim();
  const credits = parseFloat($("course-credits").value);
  const points = parseFloat($("course-grade").value);
  if (!name || !(credits > 0) || isNaN(points)) return;
  state.courses.push({ id: uid(), name, credits, points });
  save();
  $("course-name").value = "";
  renderGpa();
});

["prior-credits", "prior-gpa"].forEach((id) => {
  $(id).addEventListener("input", () => {
    state.priorCredits = $("prior-credits").value;
    state.priorGpa = $("prior-gpa").value;
    save();
    renderGpa();
  });
});

function renderGpa() {
  $("prior-credits").value = state.priorCredits || "";
  $("prior-gpa").value = state.priorGpa || "";

  const termCredits = state.courses.reduce((s, c) => s + c.credits, 0);
  const termPoints = state.courses.reduce((s, c) => s + c.credits * c.points, 0);
  const termGpa = termCredits ? termPoints / termCredits : null;

  const priorCredits = parseFloat(state.priorCredits) || 0;
  const priorGpa = parseFloat(state.priorGpa);
  let cumulative = termGpa;
  if (priorCredits > 0 && !isNaN(priorGpa)) {
    const totalCredits = priorCredits + termCredits;
    cumulative = totalCredits
      ? (priorCredits * priorGpa + termPoints) / totalCredits
      : priorGpa;
  }

  $("term-gpa").textContent = termGpa === null ? "—" : termGpa.toFixed(2);
  $("term-credits").textContent = termCredits + " credit" + (termCredits === 1 ? "" : "s") + " this term";
  $("cumulative-gpa").textContent = cumulative === null ? "—" : cumulative.toFixed(2);
  $("cumulative-credits").textContent = priorCredits > 0
    ? (priorCredits + termCredits) + " total credits"
    : "add prior record for cumulative";
  $("term-points").textContent = termPoints.toFixed(1);

  $("course-list").innerHTML = state.courses.map((c) =>
    "<tr><td>" + esc(c.name) + "</td><td>" + c.credits + "</td><td>" +
    (GRADE_LETTERS[String(c.points)] || c.points) + " (" + c.points.toFixed(1) + ")</td><td>" +
    (c.credits * c.points).toFixed(1) + "</td>" +
    '<td><button class="icon-btn" type="button" data-delete-course="' + c.id +
    '" aria-label="Delete ' + esc(c.name) + '">✕</button></td></tr>'
  ).join("");
  $("course-empty").hidden = state.courses.length > 0;

  $("course-list").querySelectorAll("[data-delete-course]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.courses = state.courses.filter((c) => c.id !== btn.dataset.deleteCourse);
      save();
      renderGpa();
    });
  });
}

/* ---------------- Scholarships ---------------- */
$("scholarship-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("scholarship-name").value.trim();
  const amount = parseFloat($("scholarship-amount").value);
  const deadline = $("scholarship-deadline").value;
  if (!name || isNaN(amount) || !deadline) return;
  state.scholarships.push({
    id: uid(), name, amount, deadline,
    status: $("scholarship-status").value, example: false
  });
  save();
  e.target.reset();
  renderScholarships();
});

function renderScholarships() {
  const items = [...state.scholarships].sort((a, b) => a.deadline.localeCompare(b.deadline));
  const active = items.filter((s) => s.status !== "lost");
  const total = active.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const soon = items.filter((s) => {
    const d = daysUntil(s.deadline);
    return d !== null && d >= 0 && d <= 30 && s.status !== "submitted" && s.status !== "won" && s.status !== "lost";
  }).length;
  const next = items.find((s) => daysUntil(s.deadline) >= 0 && s.status !== "lost");

  $("scholarship-total").textContent = money(total);
  $("scholarship-count").textContent = items.length + " scholarship" + (items.length === 1 ? "" : "s") + " tracked";
  $("scholarship-soon").textContent = soon;
  $("scholarship-next").textContent = next ? formatDate(next.deadline) : "—";
  $("scholarship-next-name").textContent = next
    ? next.name.replace(/^EXAMPLE — /, "") + " · " + money(next.amount)
    : "nothing tracked";

  const badge = $("scholarship-badge");
  badge.hidden = soon === 0;
  badge.textContent = soon;

  $("scholarship-list").innerHTML = items.map((s) => {
    const days = daysUntil(s.deadline);
    const overdue = days !== null && days < 0 && s.status !== "submitted" && s.status !== "won";
    return '<li class="' + (overdue ? "overdue" : "") + '">' +
      '<div class="item-main"><div class="item-title">' + esc(s.name) + "</div>" +
      '<div class="item-sub">Deadline ' + formatDate(s.deadline) + " · " +
      (STATUS_LABELS[s.status] || s.status) + "</div></div>" +
      (s.example ? '<span class="pill example">example</span>' : "") +
      countdownPill(days, "Due today!") +
      '<span class="item-amount">' + money(s.amount) + "</span>" +
      '<button class="icon-btn" type="button" data-delete-scholarship="' + s.id +
      '" aria-label="Delete ' + esc(s.name) + '">✕</button></li>';
  }).join("");
  $("scholarship-empty").hidden = items.length > 0;

  $("scholarship-list").querySelectorAll("[data-delete-scholarship]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.scholarships = state.scholarships.filter((s) => s.id !== btn.dataset.deleteScholarship);
      save();
      renderScholarships();
    });
  });
}

/* ---------------- Budget ---------------- */
function budgetForm(formId, nameId, amountId, key) {
  $(formId).addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $(nameId).value.trim();
    const amount = parseFloat($(amountId).value);
    if (!name || isNaN(amount)) return;
    state[key].push({ id: uid(), name, amount });
    save();
    e.target.reset();
    renderBudget();
  });
}
budgetForm("income-form", "income-name", "income-amount", "income");
budgetForm("expense-form", "expense-name", "expense-amount", "expenses");

function renderBudgetList(listId, emptyId, key) {
  const items = state[key];
  $(listId).innerHTML = items.map((item) =>
    '<li><div class="item-main"><div class="item-title">' + esc(item.name) + "</div></div>" +
    '<span class="item-amount">' + money(item.amount) + "</span>" +
    '<button class="icon-btn" type="button" data-delete-' + key + '="' + item.id +
    '" aria-label="Delete ' + esc(item.name) + '">✕</button></li>'
  ).join("");
  $(emptyId).hidden = items.length > 0;
  $(listId).querySelectorAll("[data-delete-" + key + "]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state[key] = state[key].filter((i) => i.id !== btn.dataset["delete" + key[0].toUpperCase() + key.slice(1)]);
      save();
      renderBudget();
    });
  });
}

function renderBudget() {
  renderBudgetList("income-list", "income-empty", "income");
  renderBudgetList("expense-list", "expense-empty", "expenses");

  const income = state.income.reduce((s, i) => s + i.amount, 0);
  const expenses = state.expenses.reduce((s, i) => s + i.amount, 0);
  const remaining = income - expenses;
  const savingsRate = income > 0 ? (remaining / income) * 100 : null;

  $("budget-income").textContent = money(income);
  $("budget-expenses").textContent = money(expenses);
  const remainingEl = $("budget-remaining");
  remainingEl.textContent = (remaining < 0 ? "−" : "") + money(Math.abs(remaining));
  remainingEl.className = "stat-value " + (remaining < 0 ? "negative" : remaining > 0 ? "positive" : "");
  $("budget-monthly").textContent = money(Math.abs(remaining) / 4) + " / month (4-mo term)";
  $("budget-savings-rate").textContent = savingsRate === null ? "—" : savingsRate.toFixed(0) + "%";

  const fill = $("budget-bar-fill");
  const pct = income > 0 ? Math.min(100, (expenses / income) * 100) : 0;
  fill.style.width = pct + "%";
  fill.classList.toggle("over", expenses > income && income > 0);

  const verdict = $("budget-verdict");
  if (income === 0 && expenses === 0) {
    verdict.textContent = "Add income and expenses to see where you stand.";
  } else if (remaining < 0) {
    verdict.textContent = "⚠️ You're " + money(Math.abs(remaining)) + " short this semester. Cut an expense, add income, or apply for one more scholarship.";
  } else if (savingsRate !== null && savingsRate >= 20) {
    verdict.textContent = "✅ Strong: you're keeping " + savingsRate.toFixed(0) + "% of your income. Future you says thanks.";
  } else if (remaining === 0) {
    verdict.textContent = "Exactly break-even. One surprise expense breaks it — build a small buffer.";
  } else {
    verdict.textContent = "You're in the green by " + money(remaining) + ". Aim to keep 20%+ as a buffer if you can.";
  }
}

/* ---------------- Assignments ---------------- */
let assignmentFilter = "open";

$("assignment-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = $("assignment-title").value.trim();
  const due = $("assignment-due").value;
  if (!title || !due) return;
  state.assignments.push({
    id: uid(), title,
    course: $("assignment-course").value.trim(),
    due, done: false
  });
  save();
  e.target.reset();
  renderAssignments();
});

document.querySelectorAll("[data-filter]").forEach((chip) => {
  chip.addEventListener("click", () => {
    assignmentFilter = chip.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((c) =>
      c.classList.toggle("active", c === chip));
    renderAssignments();
  });
});

function renderAssignments() {
  const all = [...state.assignments].sort((a, b) =>
    (a.done - b.done) || a.due.localeCompare(b.due));
  const open = all.filter((a) => !a.done);
  const overdue = open.filter((a) => daysUntil(a.due) < 0).length;
  const week = open.filter((a) => {
    const d = daysUntil(a.due);
    return d !== null && d >= 0 && d <= 7;
  }).length;
  const done = all.length - open.length;

  $("assignment-open").textContent = open.length;
  $("assignment-overdue-sub").textContent = overdue + " overdue";
  $("assignment-week").textContent = week;
  $("assignment-done").textContent = done;
  $("assignment-progress").textContent = all.length
    ? Math.round((done / all.length) * 100) + "% complete"
    : "—";

  const badge = $("assignment-badge");
  badge.hidden = overdue === 0;
  badge.textContent = overdue;

  const visible = all.filter((a) =>
    assignmentFilter === "all" ? true :
    assignmentFilter === "done" ? a.done : !a.done);

  $("assignment-list").innerHTML = visible.map((a) => {
    const days = daysUntil(a.due);
    return '<li class="' + (a.done ? "done" : days < 0 ? "overdue" : "") + '">' +
      '<button class="check' + (a.done ? " checked" : "") + '" type="button" data-toggle-assignment="' + a.id +
      '" aria-label="Mark ' + esc(a.title) + (a.done ? " not done" : " done") + '">' +
      (a.done ? "✓" : "") + "</button>" +
      '<div class="item-main"><div class="item-title">' + esc(a.title) + "</div>" +
      '<div class="item-sub">' + (a.course ? esc(a.course) + " · " : "") +
      "Due " + formatDate(a.due) + "</div></div>" +
      (a.done ? '<span class="pill ok">done</span>' : countdownPill(days, "Due today!")) +
      '<button class="icon-btn" type="button" data-delete-assignment="' + a.id +
      '" aria-label="Delete ' + esc(a.title) + '">✕</button></li>';
  }).join("");
  $("assignment-empty").hidden = visible.length > 0;
  $("assignment-empty").textContent = assignmentFilter === "done"
    ? "Nothing completed yet — your first check-off awaits."
    : assignmentFilter === "open" && all.length
      ? "All caught up 🎉 Nothing open."
      : "Nothing here. Add your next deadline above and stay ahead of it.";

  $("assignment-list").querySelectorAll("[data-toggle-assignment]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.assignments.find((a) => a.id === btn.dataset.toggleAssignment);
      if (item) item.done = !item.done;
      save();
      renderAssignments();
    });
  });
  $("assignment-list").querySelectorAll("[data-delete-assignment]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.assignments = state.assignments.filter((a) => a.id !== btn.dataset.deleteAssignment);
      save();
      renderAssignments();
    });
  });
}

/* ---------------- Init ---------------- */
function renderAll() {
  renderPlanner();
  renderGpa();
  renderScholarships();
  renderBudget();
  renderAssignments();
}

save(); // persist seeded examples on first run
renderAll();
