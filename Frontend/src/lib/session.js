const STORAGE_KEY = 'helpyuu.session';

export const SESSION_EVENT = 'helpyuu:session';

export const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? null;
  } catch {
    return null;
  }
};

export const writeStoredUser = (user) => {
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* storage unavailable — the session simply won't survive a reload */
  }
  window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail: user ?? null }));
};
