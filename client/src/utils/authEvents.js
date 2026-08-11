const listeners = new Set();

export const authEvents = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  emit(payload) {
    listeners.forEach((listener) => listener(payload));
  },
};
