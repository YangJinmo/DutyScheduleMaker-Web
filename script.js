(() => {
  "use strict";

  const THEME_KEY = "dsm-theme";
  const DATA_KEY = "dsm-duty-data";
  const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

  const els = {
    themeToggle: document.getElementById("themeToggle"),
    themeIcon: document.getElementById("themeIcon"),
    prevMonth: document.getElementById("prevMonth"),
    nextMonth: document.getElementById("nextMonth"),
    todayBtn: document.getElementById("todayBtn"),
    monthLabel: document.getElementById("monthLabel"),
    weekdayRow: document.getElementById("weekdayRow"),
    calendarGrid: document.getElementById("calendarGrid"),
    editorOverlay: document.getElementById("editorOverlay"),
    editorInput: document.getElementById("editorInput"),
    editorSave: document.getElementById("editorSave"),
    editorCancel: document.getElementById("editorCancel"),
    editorClear: document.getElementById("editorClear"),
  };

  let viewDate = new Date();
  viewDate.setDate(1);
  let editingKey = null; // "YYYY-M-D" of the cell currently being edited

  // ---------- Theme ----------
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") {
      document.documentElement.setAttribute("data-theme", saved);
    }
    updateThemeIcon();
  }

  function updateThemeIcon() {
    const isDark = getEffectiveTheme() === "dark";
    els.themeIcon.textContent = isDark ? "☀️" : "🌙";
    els.themeToggle.setAttribute(
      "aria-label",
      isDark ? "라이트모드 전환" : "다크모드 전환"
    );
  }

  function getEffectiveTheme() {
    const attr = document.documentElement.getAttribute("data-theme");
    if (attr) return attr;
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function toggleTheme() {
    const next = getEffectiveTheme() === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
    updateThemeIcon();
  }

  // ---------- Data persistence ----------
  function loadData() {
    try {
      return JSON.parse(localStorage.getItem(DATA_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveData(data) {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
  }

  function monthKey(date) {
    return `${date.getFullYear()}-${date.getMonth() + 1}`;
  }

  function getDutyEntry(date, day) {
    const data = loadData();
    return data[monthKey(date)]?.[day] || "";
  }

  function setDutyEntry(date, day, value) {
    const data = loadData();
    const mKey = monthKey(date);
    if (!data[mKey]) data[mKey] = {};
    if (value.trim() === "") {
      delete data[mKey][day];
      if (Object.keys(data[mKey]).length === 0) delete data[mKey];
    } else {
      data[mKey][day] = value.trim();
    }
    saveData(data);
  }

  // ---------- Rendering ----------
  function renderWeekdayRow() {
    els.weekdayRow.innerHTML = WEEKDAYS.map((w) => `<span>${w}</span>`).join("");
  }

  function renderMonthLabel() {
    els.monthLabel.textContent = `${viewDate.getFullYear()}년 ${viewDate.getMonth() + 1}월`;
  }

  function renderGrid() {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    const today = new Date();
    const isCurrentMonth =
      today.getFullYear() === year && today.getMonth() === month;

    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const day = i - firstWeekday + 1;
      if (day < 1 || day > daysInMonth) {
        cells.push(`<div class="day-cell is-empty"></div>`);
        continue;
      }

      const weekdayIndex = i % 7;
      const isSunday = weekdayIndex === 0;
      const isToday = isCurrentMonth && today.getDate() === day;
      const entry = getDutyEntry(viewDate, day);
      const chips = entry
        ? entry
            .split(",")
            .map((n) => n.trim())
            .filter(Boolean)
            .map((n) => `<span class="day-cell__duty-name">${escapeHtml(n)}</span>`)
            .join("")
        : "";

      cells.push(`
        <button
          type="button"
          class="day-cell is-interactive${isSunday ? " is-sunday" : ""}${isToday ? " is-today" : ""}"
          data-day="${day}"
          aria-label="${month + 1}월 ${day}일 당직자 편집"
        >
          <span class="day-cell__date">${day}</span>
          <span class="day-cell__duty">${chips}</span>
        </button>
      `);
    }

    els.calendarGrid.innerHTML = cells.join("");

    els.calendarGrid.querySelectorAll(".day-cell.is-interactive").forEach((cell) => {
      cell.addEventListener("click", () => openEditor(Number(cell.dataset.day)));
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function render() {
    renderMonthLabel();
    renderGrid();
  }

  // ---------- Editor dialog ----------
  function openEditor(day) {
    editingKey = day;
    els.editorInput.value = getDutyEntry(viewDate, day);
    els.editorOverlay.hidden = false;
    els.editorInput.focus();
  }

  function closeEditor() {
    els.editorOverlay.hidden = true;
    editingKey = null;
  }

  function saveEditor() {
    if (editingKey === null) return;
    setDutyEntry(viewDate, editingKey, els.editorInput.value);
    closeEditor();
    render();
  }

  function clearEditor() {
    els.editorInput.value = "";
  }

  // ---------- Navigation ----------
  function goToPrevMonth() {
    viewDate.setMonth(viewDate.getMonth() - 1);
    render();
  }

  function goToNextMonth() {
    viewDate.setMonth(viewDate.getMonth() + 1);
    render();
  }

  function goToToday() {
    viewDate = new Date();
    viewDate.setDate(1);
    render();
  }

  // ---------- Events ----------
  els.themeToggle.addEventListener("click", toggleTheme);
  els.prevMonth.addEventListener("click", goToPrevMonth);
  els.nextMonth.addEventListener("click", goToNextMonth);
  els.todayBtn.addEventListener("click", goToToday);
  els.editorSave.addEventListener("click", saveEditor);
  els.editorCancel.addEventListener("click", closeEditor);
  els.editorClear.addEventListener("click", clearEditor);
  els.editorOverlay.addEventListener("click", (e) => {
    if (e.target === els.editorOverlay) closeEditor();
  });
  els.editorInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") saveEditor();
    if (e.key === "Escape") closeEditor();
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (!localStorage.getItem(THEME_KEY)) updateThemeIcon();
    });

  // ---------- Init ----------
  initTheme();
  renderWeekdayRow();
  render();
})();
