const KEYS = {
  TOKEN: 'agripredict_access_token',
  THEME: 'agripredict_theme',
  USER: 'agripredict_user',
};

export const localStorageService = {
  getToken() {
    return localStorage.getItem(KEYS.TOKEN);
  },
  setToken(token) {
    localStorage.setItem(KEYS.TOKEN, token);
  },
  clearToken() {
    localStorage.removeItem(KEYS.TOKEN);
  },
  getUser() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.USER));
    } catch (error) {
      return null;
    }
  },
  setUser(user) {
    localStorage.setItem(KEYS.USER, JSON.stringify(user));
  },
  clearUser() {
    localStorage.removeItem(KEYS.USER);
  },
  getTheme() {
    return localStorage.getItem(KEYS.THEME) || 'light';
  },
  setTheme(mode) {
    localStorage.setItem(KEYS.THEME, mode);
  },
  clearAuth() {
    localStorage.removeItem(KEYS.TOKEN);
    localStorage.removeItem(KEYS.USER);
  },
};
