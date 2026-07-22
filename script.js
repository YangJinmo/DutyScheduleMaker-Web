(() => {
  "use strict";

  const THEME_KEY = "dsm-theme";
  const DATA_KEY = "dsm-duty-data";
  const MEMBERS_KEY = "dsm-duty-members";
  const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
  const DUTY_TYPES = ["휴", "2일휴대", "연"];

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
    editorTitle: document.getElementById("editorTitle"),
    editorClose: document.getElementById("editorClose"),
    assignmentList: document.getElementById("assignmentList"),
    assignmentEmpty: document.getElementById("assignmentEmpty"),
    assignmentComplete: document.getElementById("assignmentComplete"),
    assignMemberSelect: document.getElementById("assignMemberSelect"),
    assignTypeSelect: document.getElementById("assignTypeSelect"),
    assignAddBtn: document.getElementById("assignAddBtn"),
    assignNoMember: document.getElementById("assignNoMember"),

    staffManageBtn: document.getElementById("staffManageBtn"),
    staffOverlay: document.getElementById("staffOverlay"),
    staffClose: document.getElementById("staffClose"),
    staffNameInput: document.getElementById("staffNameInput"),
    staffAddBtn: document.getElementById("staffAddBtn"),
    staffList: document.getElementById("staffList"),
    staffEmpty: document.getElementById("staffEmpty"),
  };

  let viewDate = new Date();
  viewDate.setDate(1);
  let editingDay = null; // day number currently open in the assignment dialog
  let editingStaffId = null; // member id currently in inline-edit mode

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

  // ---------- Staff (당직자 목록) persistence ----------
  function loadMembers() {
    try {
      return JSON.parse(localStorage.getItem(MEMBERS_KEY)) || [];
    } catch {
      return [];
    }
  }

  function saveMembers(members) {
    localStorage.setItem(MEMBERS_KEY, JSON.stringify(members));
  }

  function getMemberName(id) {
    const member = loadMembers().find((m) => m.id === id);
    return member ? member.name : "(삭제된 당직자)";
  }

  function addMember(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const members = loadMembers();
    members.push({ id: `m${Date.now()}${Math.random().toString(16).slice(2, 6)}`, name: trimmed });
    saveMembers(members);
  }

  function updateMember(id, name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    const members = loadMembers();
    const target = members.find((m) => m.id === id);
    if (target) target.name = trimmed;
    saveMembers(members);
  }

  function deleteMember(id) {
    saveMembers(loadMembers().filter((m) => m.id !== id));
  }

  // ---------- Duty assignment persistence ----------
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

  function getAssignments(date, day) {
    const data = loadData();
    const entry = data[monthKey(date)]?.[day];
    return Array.isArray(entry) ? entry : [];
  }

  function addAssignment(date, day, memberId, type) {
    const data = loadData();
    const mKey = monthKey(date);
    if (!data[mKey]) data[mKey] = {};
    if (!Array.isArray(data[mKey][day])) data[mKey][day] = [];
    data[mKey][day].push({ memberId, type });
    saveData(data);
  }

  function removeAssignment(date, day, index) {
    const data = loadData();
    const mKey = monthKey(date);
    if (!Array.isArray(data[mKey]?.[day])) return;
    data[mKey][day].splice(index, 1);
    if (data[mKey][day].length === 0) delete data[mKey][day];
    if (Object.keys(data[mKey]).length === 0) delete data[mKey];
    saveData(data);
  }

  // ---------- Calendar rendering ----------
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
      const assignments = getAssignments(viewDate, day);
      const chips = assignments
        .map((a) => {
          const name = getMemberName(a.memberId);
          return `<span class="day-cell__duty-name" data-type="${escapeHtml(a.type)}" title="${escapeHtml(name)} · ${escapeHtml(a.type)}">${escapeHtml(name)}</span>`;
        })
        .join("");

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

  // ---------- Assignment editor dialog ----------
  function populateMemberSelect() {
    const members = loadMembers();
    const assignedIds = new Set(getAssignments(viewDate, editingDay).map((a) => a.memberId));
    const availableMembers = members.filter((m) => !assignedIds.has(m.id));

    els.assignMemberSelect.innerHTML = availableMembers
      .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.name)}</option>`)
      .join("");

    const hasMembers = members.length > 0;
    const hasAvailableMembers = availableMembers.length > 0;
    els.assignMemberSelect.disabled = !hasAvailableMembers;
    els.assignTypeSelect.disabled = !hasAvailableMembers;
    els.assignAddBtn.disabled = !hasAvailableMembers;
    els.assignNoMember.hidden = hasMembers;
    els.assignmentComplete.hidden = !(hasMembers && !hasAvailableMembers);
  }

  function renderAssignmentList() {
    const assignments = getAssignments(viewDate, editingDay);

    els.assignmentList.innerHTML = assignments
      .map(
        (a, index) => `
        <li>
          <span class="assignment-item__info">
            <span class="assignment-item__badge" data-type="${escapeHtml(a.type)}">${escapeHtml(a.type)}</span>
            <span class="assignment-item__name">${escapeHtml(getMemberName(a.memberId))}</span>
          </span>
          <button type="button" class="list-item-remove" data-index="${index}" aria-label="배정 삭제">✕</button>
        </li>
      `
      )
      .join("");

    els.assignmentEmpty.hidden = assignments.length > 0;

    els.assignmentList.querySelectorAll(".list-item-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        removeAssignment(viewDate, editingDay, Number(btn.dataset.index));
        populateMemberSelect();
        renderAssignmentList();
        render();
      });
    });
  }

  function openEditor(day) {
    if (loadMembers().length === 0) {
      openStaffManager();
      return;
    }
    editingDay = day;
    els.editorTitle.textContent = `${viewDate.getMonth() + 1}월 ${day}일 당직 배정`;
    populateMemberSelect();
    renderAssignmentList();
    els.editorOverlay.hidden = false;
  }

  function closeEditor() {
    els.editorOverlay.hidden = true;
    editingDay = null;
  }

  function handleAddAssignment() {
    if (editingDay === null) return;
    const memberId = els.assignMemberSelect.value;
    const type = els.assignTypeSelect.value;
    if (!memberId || !type) return;
    addAssignment(viewDate, editingDay, memberId, type);
    populateMemberSelect();
    renderAssignmentList();
    render();
  }

  // ---------- Staff manager dialog ----------
  function renderStaffList() {
    const members = loadMembers();

    els.staffList.innerHTML = members
      .map((m) => {
        if (m.id === editingStaffId) {
          return `
            <li data-id="${escapeHtml(m.id)}">
              <input type="text" class="staff-item__edit-input" value="${escapeHtml(m.name)}" autocomplete="off">
              <div class="staff-item__actions">
                <button type="button" class="staff-item__btn staff-save" data-id="${escapeHtml(m.id)}">저장</button>
                <button type="button" class="staff-item__btn staff-cancel">취소</button>
              </div>
            </li>
          `;
        }
        return `
          <li data-id="${escapeHtml(m.id)}">
            <span class="staff-item__name">${escapeHtml(m.name)}</span>
            <div class="staff-item__actions">
              <button type="button" class="staff-item__btn staff-edit" data-id="${escapeHtml(m.id)}">수정</button>
              <button type="button" class="staff-item__btn staff-item__btn--danger staff-delete" data-id="${escapeHtml(m.id)}">삭제</button>
            </div>
          </li>
        `;
      })
      .join("");

    els.staffEmpty.hidden = members.length > 0;

    els.staffList.querySelectorAll(".staff-edit").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingStaffId = btn.dataset.id;
        renderStaffList();
        const input = els.staffList.querySelector(".staff-item__edit-input");
        if (input) {
          input.focus();
          input.select();
        }
      });
    });

    els.staffList.querySelectorAll(".staff-cancel").forEach((btn) => {
      btn.addEventListener("click", () => {
        editingStaffId = null;
        renderStaffList();
      });
    });

    els.staffList.querySelectorAll(".staff-save").forEach((btn) => {
      btn.addEventListener("click", () => commitStaffEdit(btn.dataset.id));
    });

    els.staffList.querySelectorAll(".staff-item__edit-input").forEach((input) => {
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
          commitStaffEdit(editingStaffId);
        }
        if (e.key === "Escape") {
          editingStaffId = null;
          renderStaffList();
        }
      });
    });

    els.staffList.querySelectorAll(".staff-delete").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteMember(btn.dataset.id);
        if (editingStaffId === btn.dataset.id) editingStaffId = null;
        renderStaffList();
      });
    });
  }

  function commitStaffEdit(id) {
    const input = els.staffList.querySelector(".staff-item__edit-input");
    if (!input) return;
    updateMember(id, input.value);
    editingStaffId = null;
    renderStaffList();
  }

  function openStaffManager() {
    editingStaffId = null;
    renderStaffList();
    els.staffOverlay.hidden = false;
    els.staffNameInput.value = "";
    els.staffNameInput.focus();
  }

  function closeStaffManager() {
    els.staffOverlay.hidden = true;
    editingStaffId = null;
    // Assignment dialog's member dropdown may be stale after staff changes.
    if (editingDay !== null) {
      populateMemberSelect();
      renderAssignmentList();
    }
    render();
  }

  function handleAddStaff() {
    addMember(els.staffNameInput.value);
    els.staffNameInput.value = "";
    els.staffNameInput.focus();
    renderStaffList();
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

  els.editorClose.addEventListener("click", closeEditor);
  els.assignAddBtn.addEventListener("click", handleAddAssignment);
  els.editorOverlay.addEventListener("click", (e) => {
    if (e.target === els.editorOverlay) closeEditor();
  });

  els.staffManageBtn.addEventListener("click", openStaffManager);
  els.staffClose.addEventListener("click", closeStaffManager);
  els.staffAddBtn.addEventListener("click", handleAddStaff);
  els.staffNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
      handleAddStaff();
    }
  });
  els.staffOverlay.addEventListener("click", (e) => {
    if (e.target === els.staffOverlay) closeStaffManager();
  });

  window
    .matchMedia("(prefers-color-scheme: dark)")
    .addEventListener("change", () => {
      if (!localStorage.getItem(THEME_KEY)) updateThemeIcon();
    });

  // ---------- Init ----------
  els.assignTypeSelect.innerHTML = DUTY_TYPES.map(
    (t) => `<option value="${t}">${t}</option>`
  ).join("");

  initTheme();
  renderWeekdayRow();
  render();
})();
