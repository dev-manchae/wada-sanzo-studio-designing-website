/**
 * Application Service: Validated Local Project Storage (Favorites, Boards, Notes, Preferences).
 */

const STORAGE_KEY = "wada-sanzo-studio:v1";

const DEFAULT_STATE = Object.freeze({
  favorites: [142, 234, 88, 312],
  boards: [
    {
      id: "brand-starter",
      name: "Brand & Web Inspiration",
      comboIds: [142, 234],
      note: "High-contrast warm editorial combinations."
    },
    {
      id: "interior-starter",
      name: "Interior & Packaging",
      comboIds: [88, 312],
      note: "Calm wabi-sabi earth & muted mineral tones."
    }
  ],
  notes: {},
  prefs: {
    version: 2,
    theme: "washi",
    bgMode: "clean",
    grain: false,
    reducedMotion: false
  }
});

function sanitizeComboId(id) {
  const n = Number(id);
  return Number.isInteger(n) && n >= 1 && n <= 348 ? n : null;
}

export function validateUserState(raw) {
  if (!raw || typeof raw !== "object") {
    return structuredClone(DEFAULT_STATE);
  }

  const favorites = Array.isArray(raw.favorites)
    ? [...new Set(raw.favorites.map(sanitizeComboId).filter((v) => v !== null))]
    : [...DEFAULT_STATE.favorites];

  const boards = Array.isArray(raw.boards)
    ? raw.boards
        .filter((b) => b && typeof b.name === "string" && b.name.trim())
        .slice(0, 40)
        .map((b, idx) => ({
          id: typeof b.id === "string" && b.id ? b.id.slice(0, 48) : `board-${idx + 1}`,
          name: b.name.trim().slice(0, 60),
          comboIds: Array.isArray(b.comboIds)
            ? [...new Set(b.comboIds.map(sanitizeComboId).filter((v) => v !== null))]
            : [],
          note: typeof b.note === "string" ? b.note.slice(0, 280) : ""
        }))
    : structuredClone(DEFAULT_STATE.boards);

  const notes = {};
  if (raw.notes && typeof raw.notes === "object") {
    for (const [k, v] of Object.entries(raw.notes)) {
      const id = sanitizeComboId(k);
      if (id !== null && typeof v === "string" && v.trim()) {
        notes[id] = v.trim().slice(0, 400);
      }
    }
  }

  const rawPrefs = raw.prefs && typeof raw.prefs === "object" ? raw.prefs : {};
  const isV2 = rawPrefs.version === 2;
  const prefs = {
    version: 2,
    theme: rawPrefs.theme === "ink" ? "ink" : "washi",
    bgMode: isV2 && ["clean", "aurora", "spotlight"].includes(rawPrefs.bgMode) ? rawPrefs.bgMode : "clean",
    grain: isV2 ? rawPrefs.grain === true : false,
    reducedMotion: rawPrefs.reducedMotion === true
  };

  return { favorites, boards, notes, prefs };
}

export function loadUserState(storage = globalThis.localStorage) {
  try {
    const serialized = storage?.getItem(STORAGE_KEY);
    if (!serialized) return structuredClone(DEFAULT_STATE);
    return validateUserState(JSON.parse(serialized));
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export function saveUserState(state, storage = globalThis.localStorage) {
  try {
    const clean = validateUserState(state);
    storage?.setItem(STORAGE_KEY, JSON.stringify(clean));
    return true;
  } catch {
    return false;
  }
}
