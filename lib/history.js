const STORAGE_KEY = "bd_electricity_bill_history_v1";
const DRAFT_KEY = "bd_electricity_bill_draft_v1";
const MAX_HISTORY_ITEMS = 20;

/**
 * Load saved bill calculations from localStorage (client-only).
 * @returns {Array}
 */
export function loadHistory() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY_ITEMS) : [];
  } catch {
    return [];
  }
}

/**
 * Save a new calculation entry to localStorage, capped at 20 items.
 * @param {object} entry
 * @returns {Array} Updated history list
 */
export function saveHistoryEntry(entry) {
  if (typeof window === "undefined") return [];
  const current = loadHistory();
  const next = [entry, ...current].slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota/storage errors in private browsing
  }
  return next;
}

/**
 * Remove a single entry by id.
 * @param {string} id
 * @returns {Array}
 */
export function deleteHistoryEntry(id) {
  if (typeof window === "undefined") return [];
  const next = loadHistory().filter((item) => item.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

/**
 * Clear all saved history entries.
 * @returns {Array}
 */
export function clearHistory() {
  if (typeof window === "undefined") return [];
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return [];
}

/**
 * Load autosaved form draft from localStorage (client-only).
 * @returns {object|null}
 */
export function loadDraft() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Save form draft to localStorage.
 * @param {object} values
 */
export function saveDraft(values) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Clear form draft from localStorage.
 */
export function clearDraft() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Ignore storage errors
  }
}
