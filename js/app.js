"use strict";

/* ==========================================================================
   TaskFlow – Stage 5: CRUD, Dashboard & LocalStorage
   ========================================================================== */

const ALLOWED_CATEGORIES = ["Work", "Study", "Personal"];
const ALLOWED_PRIORITIES = ["Low", "Medium", "High"];
const ALLOWED_STATUSES = ["Pending", "In Progress", "Completed"];

const PRIORITY_RANK_MAP = {
  High: 3,
  Medium: 2,
  Low: 1,
};

const STATUS_STYLE_MAP = {
  Pending: {
    cardClass: "task-card--pending",
    badgeClass: "badge--status-pending",
  },
  "In Progress": {
    cardClass: "task-card--in-progress",
    badgeClass: "badge--status-in-progress",
  },
  Completed: {
    cardClass: "task-card--completed",
    badgeClass: "badge--status-completed",
  },
};

const PRIORITY_STYLE_MAP = {
  Low: "badge--priority-low",
  Medium: "badge--priority-medium",
  High: "badge--priority-high",
};

const DEFAULT_VIEW_STATE = {
  search: "",
  status: "All",
  category: "All",
  priority: "All",
  sortBy: "dueDate",
};

// Single source of truth for tasks, restored from browser storage on startup
let tasks = [];
let editingTaskId = null;
let viewState = { ...DEFAULT_VIEW_STATE };

// Cached DOM element references
const dom = {
  feedbackRegion: document.getElementById("feedback-region"),
  countTotal: document.getElementById("count-total"),
  countPending: document.getElementById("count-pending"),
  countInProgress: document.getElementById("count-in-progress"),
  countCompleted: document.getElementById("count-completed"),
  formHeading: document.getElementById("form-heading"),
  taskForm: document.getElementById("task-form"),
  titleInput: document.getElementById("task-title"),
  descriptionInput: document.getElementById("task-description"),
  categorySelect: document.getElementById("task-category"),
  prioritySelect: document.getElementById("task-priority"),
  dueDateInput: document.getElementById("task-due-date"),
  statusSelect: document.getElementById("task-status"),
  submitBtn: document.getElementById("submit-btn"),
  cancelEditBtn: document.getElementById("cancel-edit-btn"),
  searchInput: document.getElementById("search-input"),
  filterStatus: document.getElementById("filter-status"),
  filterCategory: document.getElementById("filter-category"),
  filterPriority: document.getElementById("filter-priority"),
  sortTasks: document.getElementById("sort-tasks"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  taskList: document.getElementById("task-list"),
  emptyState: document.getElementById("empty-state"),
  emptyStateTitle: document.getElementById("empty-state-title"),
  emptyStateMessage: document.getElementById("empty-state-message"),
  errors: {
    title: document.getElementById("title-error"),
    description: document.getElementById("description-error"),
    category: document.getElementById("category-error"),
    priority: document.getElementById("priority-error"),
    dueDate: document.getElementById("due-date-error"),
    status: document.getElementById("status-error"),
  },
};

/**
 * Generates a unique task ID, preferring crypto.randomUUID() when available.
 */
function generateTaskId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Returns today's local calendar date formatted as YYYY-MM-DD.
 * Uses local date getters rather than UTC ISO strings to avoid timezone drift.
 */
function getTodayLocalDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Returns true when an incomplete task has a due date strictly before today.
 * Completed tasks and tasks due today are never marked overdue.
 */
function isTaskOverdue(task, todayDateStr = getTodayLocalDateString()) {
  if (task.status === "Completed") {
    return false;
  }
  return task.dueDate < todayDateStr;
}

/**
 * Checks whether a string is a valid YYYY-MM-DD calendar date.
 * Past dates are allowed.
 */
function isValidDateString(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  );
}

/**
 * Validates and normalizes form values before creating or updating a task.
 */
function validateTaskInputs(rawValues) {
  const title = rawValues.title.trim();
  const description = rawValues.description.trim();
  const { category, priority, dueDate, status } = rawValues;
  const errors = {};

  if (title.length < 3 || title.length > 80) {
    errors.title = "Title must be between 3 and 80 characters.";
  }

  if (description.length > 300) {
    errors.description = "Description cannot exceed 300 characters.";
  }

  if (!ALLOWED_CATEGORIES.includes(category)) {
    errors.category = "Please choose a valid category (Work, Study, Personal).";
  }

  if (!ALLOWED_PRIORITIES.includes(priority)) {
    errors.priority = "Please choose a valid priority (Low, Medium, High).";
  }

  if (!isValidDateString(dueDate)) {
    errors.dueDate = "Please provide a valid due date.";
  }

  if (!ALLOWED_STATUSES.includes(status)) {
    errors.status =
      "Please choose a valid status (Pending, In Progress, Completed).";
  }

  return {
    isValid: Object.keys(errors).length === 0,
    values: { title, description, category, priority, dueDate, status },
    errors,
  };
}

/**
 * Clears all inline validation messages and invalid input states.
 */
function clearValidationErrors() {
  const fieldMap = {
    title: dom.titleInput,
    description: dom.descriptionInput,
    category: dom.categorySelect,
    priority: dom.prioritySelect,
    dueDate: dom.dueDateInput,
    status: dom.statusSelect,
  };

  Object.keys(fieldMap).forEach((key) => {
    fieldMap[key].classList.remove("is-invalid");
    fieldMap[key].removeAttribute("aria-invalid");
    dom.errors[key].textContent = "";
  });
}

/**
 * Displays inline validation errors and moves focus to the first invalid field.
 */
function displayValidationErrors(errors) {
  const fieldOrder = [
    ["title", dom.titleInput],
    ["description", dom.descriptionInput],
    ["category", dom.categorySelect],
    ["priority", dom.prioritySelect],
    ["dueDate", dom.dueDateInput],
    ["status", dom.statusSelect],
  ];

  let firstInvalidInput = null;

  fieldOrder.forEach(([key, inputElement]) => {
    if (errors[key]) {
      inputElement.classList.add("is-invalid");
      inputElement.setAttribute("aria-invalid", "true");
      dom.errors[key].textContent = errors[key];
      if (!firstInvalidInput) {
        firstInvalidInput = inputElement;
      }
    }
  });

  if (firstInvalidInput) {
    firstInvalidInput.focus();
  }
}

/**
 * Displays an accessible status message in the top feedback region.
 */
function showFeedback(message, type = "info") {
  dom.feedbackRegion.classList.remove("is-success", "is-error", "is-info");
  if (message) {
    dom.feedbackRegion.classList.add(`is-${type}`);
  }
  dom.feedbackRegion.textContent = message;
}

/**
 * Resets the form and exits edit mode back to Add Task mode.
 */
function resetTaskForm() {
  editingTaskId = null;
  dom.taskForm.reset();
  dom.formHeading.textContent = "Add New Task";
  dom.submitBtn.textContent = "Add Task";
  dom.cancelEditBtn.hidden = true;
  clearValidationErrors();
}

/**
 * Updates the four live summary cards using all tasks regardless of filters.
 */
function updateSummaryCounts() {
  let pendingCount = 0;
  let inProgressCount = 0;
  let completedCount = 0;

  tasks.forEach((task) => {
    if (task.status === "Pending") {
      pendingCount += 1;
    } else if (task.status === "In Progress") {
      inProgressCount += 1;
    } else if (task.status === "Completed") {
      completedCount += 1;
    }
  });

  dom.countTotal.textContent = String(tasks.length);
  dom.countPending.textContent = String(pendingCount);
  dom.countInProgress.textContent = String(inProgressCount);
  dom.countCompleted.textContent = String(completedCount);
}

/**
 * Returns a new filtered and sorted list of tasks without mutating tasks.
 */
function getVisibleTasks() {
  const query = viewState.search.trim().toLowerCase();

  const filtered = tasks.filter((task) => {
    const matchesSearch =
      query === "" ||
      task.title.toLowerCase().includes(query) ||
      task.description.toLowerCase().includes(query);

    const matchesStatus =
      viewState.status === "All" || task.status === viewState.status;

    const matchesCategory =
      viewState.category === "All" || task.category === viewState.category;

    const matchesPriority =
      viewState.priority === "All" || task.priority === viewState.priority;

    return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
  });

  return [...filtered].sort((a, b) => {
    if (viewState.sortBy === "priority") {
      const rankDiff =
        (PRIORITY_RANK_MAP[b.priority] || 0) -
        (PRIORITY_RANK_MAP[a.priority] || 0);
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return a.dueDate.localeCompare(b.dueDate);
    }

    const dateDiff = a.dueDate.localeCompare(b.dueDate);
    if (dateDiff !== 0) {
      return dateDiff;
    }
    return (
      (PRIORITY_RANK_MAP[b.priority] || 0) -
      (PRIORITY_RANK_MAP[a.priority] || 0)
    );
  });
}

/**
 * Creates a styled badge span safely using textContent.
 */
function createBadge(text, modifierClass) {
  const badge = document.createElement("span");
  badge.className = `badge ${modifierClass}`;
  badge.textContent = text;
  return badge;
}

/**
 * Builds a single task card <li> element using createElement and textContent.
 */
function createTaskCardElement(task, todayDateStr) {
  const statusStyles =
    STATUS_STYLE_MAP[task.status] || STATUS_STYLE_MAP.Pending;
  const priorityBadgeClass =
    PRIORITY_STYLE_MAP[task.priority] || PRIORITY_STYLE_MAP.Medium;
  const overdue = isTaskOverdue(task, todayDateStr);

  const card = document.createElement("li");
  card.className = `task-card ${statusStyles.cardClass}${
    overdue ? " task-card--overdue" : ""
  }`;
  card.dataset.taskId = task.id;

  const header = document.createElement("div");
  header.className = "task-card-header";

  const title = document.createElement("h3");
  title.className = "task-card-title";
  title.textContent = task.title;
  header.appendChild(title);

  if (overdue) {
    header.appendChild(createBadge("Overdue", "badge--overdue"));
  }

  card.appendChild(header);

  if (task.description) {
    const description = document.createElement("p");
    description.className = "task-card-description";
    description.textContent = task.description;
    card.appendChild(description);
  }

  const badges = document.createElement("div");
  badges.className = "task-card-badges";
  badges.appendChild(createBadge(task.category, "badge--category"));
  badges.appendChild(
    createBadge(`${task.priority} Priority`, priorityBadgeClass)
  );
  badges.appendChild(createBadge(task.status, statusStyles.badgeClass));
  card.appendChild(badges);

  const meta = document.createElement("div");
  meta.className = "task-card-meta";
  const dueText = document.createElement("span");
  dueText.textContent = overdue
    ? `Due: ${task.dueDate} (Past due)`
    : `Due: ${task.dueDate}`;
  meta.appendChild(dueText);
  card.appendChild(meta);

  const actions = document.createElement("div");
  actions.className = "task-card-actions";

  const statusSelect = document.createElement("select");
  statusSelect.className = "task-status-select";
  statusSelect.dataset.action = "status";
  statusSelect.setAttribute("aria-label", `Change status for ${task.title}`);

  ALLOWED_STATUSES.forEach((statusOption) => {
    const option = document.createElement("option");
    option.value = statusOption;
    option.textContent = statusOption;
    if (task.status === statusOption) {
      option.selected = true;
    }
    statusSelect.appendChild(option);
  });

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "btn btn-outline btn-sm";
  editBtn.dataset.action = "edit";
  editBtn.textContent = "Edit";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "btn btn-danger btn-sm";
  deleteBtn.dataset.action = "delete";
  deleteBtn.textContent = "Delete";

  actions.append(statusSelect, editBtn, deleteBtn);
  card.appendChild(actions);

  return card;
}

/**
 * Renders the appropriate empty state message when no cards are displayed.
 */
function updateEmptyState(visibleCount) {
  if (tasks.length === 0) {
    dom.emptyStateTitle.textContent = "No tasks yet";
    dom.emptyStateMessage.textContent =
      "Add your first task using the form to start tracking daily operations.";
    dom.emptyState.hidden = false;
    return;
  }

  if (visibleCount === 0) {
    dom.emptyStateTitle.textContent = "No matching tasks";
    dom.emptyStateMessage.textContent =
      "No tasks match your current search or filters. Try adjusting or resetting your filters.";
    dom.emptyState.hidden = false;
    return;
  }

  dom.emptyState.hidden = true;
}

/**
 * Updates summary statistics, visible task cards, and empty states together.
 */
function renderDashboard() {
  updateSummaryCounts();

  const visibleTasks = getVisibleTasks();
  const todayDateStr = getTodayLocalDateString();
  const fragment = document.createDocumentFragment();

  visibleTasks.forEach((task) => {
    fragment.appendChild(createTaskCardElement(task, todayDateStr));
  });

  dom.taskList.replaceChildren(fragment);
  updateEmptyState(visibleTasks.length);
}

/**
 * Populates the form with an existing task's values for editing.
 */
function startEditingTask(taskId) {
  const targetTask = tasks.find((task) => task.id === taskId);
  if (!targetTask) {
    return;
  }

  editingTaskId = targetTask.id;
  dom.titleInput.value = targetTask.title;
  dom.descriptionInput.value = targetTask.description;
  dom.categorySelect.value = targetTask.category;
  dom.prioritySelect.value = targetTask.priority;
  dom.dueDateInput.value = targetTask.dueDate;
  dom.statusSelect.value = targetTask.status;

  dom.formHeading.textContent = "Edit Task";
  dom.submitBtn.textContent = "Save Changes";
  dom.cancelEditBtn.hidden = false;
  clearValidationErrors();
  showFeedback(`Editing "${targetTask.title}".`, "info");
  dom.titleInput.focus();
}

/**
 * Confirms and deletes a task by ID without affecting other tasks.
 */
function handleDeleteTask(taskId) {
  const targetTask = tasks.find((task) => task.id === taskId);
  if (!targetTask) {
    return;
  }

  const confirmed = window.confirm(
    `Are you sure you want to delete "${targetTask.title}"?`
  );
  if (!confirmed) {
    return;
  }

  tasks = tasks.filter((task) => task.id !== taskId);

  if (editingTaskId === taskId) {
    resetTaskForm();
  }

  renderDashboard();
  saveTasks(`Task "${targetTask.title}" deleted successfully.`);
}

/**
 * Updates a task's status directly from its card dropdown.
 */
function handleCardStatusChange(taskId, newStatus) {
  if (!ALLOWED_STATUSES.includes(newStatus)) {
    return;
  }

  const targetTask = tasks.find((task) => task.id === taskId);
  if (!targetTask) {
    return;
  }

  tasks = tasks.map((task) =>
    task.id === taskId ? { ...task, status: newStatus } : task
  );

  if (editingTaskId === taskId) {
    dom.statusSelect.value = newStatus;
  }

  renderDashboard();
  saveTasks(`Status for "${targetTask.title}" updated to "${newStatus}".`);
}

/**
 * Handles form submission for both adding a new task and saving edits.
 */
function handleFormSubmit(event) {
  event.preventDefault();
  clearValidationErrors();

  const rawValues = {
    title: dom.titleInput.value,
    description: dom.descriptionInput.value,
    category: dom.categorySelect.value,
    priority: dom.prioritySelect.value,
    dueDate: dom.dueDateInput.value,
    status: dom.statusSelect.value,
  };

  const validation = validateTaskInputs(rawValues);
  if (!validation.isValid) {
    displayValidationErrors(validation.errors);
    showFeedback("Please fix the highlighted form errors.", "error");
    return;
  }

  if (editingTaskId !== null) {
    tasks = tasks.map((task) =>
      task.id === editingTaskId
        ? { id: task.id, ...validation.values }
        : task
    );
    resetTaskForm();
    renderDashboard();
    saveTasks("Task updated successfully.");
    return;
  }

  const newTask = {
    id: generateTaskId(),
    ...validation.values,
  };

  tasks.push(newTask);
  resetTaskForm();
  renderDashboard();
  saveTasks("Task added successfully.");
}

/**
 * Cancels edit mode and preserves the original task unchanged.
 */
function handleCancelEdit() {
  if (editingTaskId === null) {
    return;
  }
  resetTaskForm();
  showFeedback("Edit cancelled. Original task kept unchanged.", "info");
}

/**
 * Updates viewState when search, filters, or sort controls change.
 */
function handleControlChange() {
  viewState.search = dom.searchInput.value;
  viewState.status = dom.filterStatus.value;
  viewState.category = dom.filterCategory.value;
  viewState.priority = dom.filterPriority.value;
  viewState.sortBy = dom.sortTasks.value;
  renderDashboard();
}

/**
 * Resets search, filters, and sorting back to default values.
 */
function handleResetFilters() {
  viewState = { ...DEFAULT_VIEW_STATE };
  dom.searchInput.value = DEFAULT_VIEW_STATE.search;
  dom.filterStatus.value = DEFAULT_VIEW_STATE.status;
  dom.filterCategory.value = DEFAULT_VIEW_STATE.category;
  dom.filterPriority.value = DEFAULT_VIEW_STATE.priority;
  dom.sortTasks.value = DEFAULT_VIEW_STATE.sortBy;
  renderDashboard();
  showFeedback("Search, filters, and sorting reset.", "info");
}

/**
 * Handles Edit and Delete button clicks via event delegation on the task list.
 */
function handleTaskListClick(event) {
  const actionButton = event.target.closest("button[data-action]");
  if (!actionButton) {
    return;
  }

  const card = actionButton.closest("[data-task-id]");
  if (!card) {
    return;
  }

  const { taskId } = card.dataset;
  if (actionButton.dataset.action === "edit") {
    startEditingTask(taskId);
  } else if (actionButton.dataset.action === "delete") {
    handleDeleteTask(taskId);
  }
}

/**
 * Handles inline status dropdown changes via event delegation on the task list.
 */
function handleTaskListChange(event) {
  const statusSelect = event.target.closest('select[data-action="status"]');
  if (!statusSelect) {
    return;
  }

  const card = statusSelect.closest("[data-task-id]");
  if (!card) {
    return;
  }

  handleCardStatusChange(card.dataset.taskId, statusSelect.value);
}

/**
 * Initializes event listeners and renders the initial dashboard state.
 */
const STORAGE_KEY = "taskflow.tasks.v1";

// Restore only valid task records; reject duplicate IDs and malformed data.
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return;
    const records = JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error("Invalid task list");
    const ids = new Set();
    tasks = records.map(record => {
      if (!record || typeof record.id !== "string" || !record.id.trim() ||
          ids.has(record.id) || typeof record.title !== "string" ||
          typeof record.description !== "string") throw new Error("Invalid task record");
      const validation = validateTaskInputs(record);
      if (!validation.isValid) throw new Error("Invalid task fields");
      ids.add(record.id);
      return { id: record.id, ...validation.values };
    });
  } catch (error) {
    tasks = [];
    showFeedback("Saved tasks could not be restored. Starting with an empty list. The next successful save will replace the stored data.", "error");
  }
}

// Persist every successful mutation and distinguish memory changes from saves.
function saveTasks(message) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    showFeedback(message, "success");
  } catch (error) {
    showFeedback("Change applied for this session, but browser storage failed. Changes may be lost on refresh.", "error");
  }
}

function init() {
  loadTasks();
  dom.taskForm.addEventListener("submit", handleFormSubmit);
  dom.cancelEditBtn.addEventListener("click", handleCancelEdit);
  dom.taskList.addEventListener("click", handleTaskListClick);
  dom.taskList.addEventListener("change", handleTaskListChange);

  dom.searchInput.addEventListener("input", handleControlChange);
  dom.filterStatus.addEventListener("change", handleControlChange);
  dom.filterCategory.addEventListener("change", handleControlChange);
  dom.filterPriority.addEventListener("change", handleControlChange);
  dom.sortTasks.addEventListener("change", handleControlChange);
  dom.resetFiltersBtn.addEventListener("click", handleResetFilters);

  renderDashboard();
}

init();
