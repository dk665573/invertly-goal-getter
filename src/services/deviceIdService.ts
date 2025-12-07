const DEVICE_ID_KEY = 'inverso_device_id';

export const deviceIdService = {
  getOrCreateDeviceId(): string {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  },

  getDeviceId(): string | null {
    return localStorage.getItem(DEVICE_ID_KEY);
  },

  clearDeviceId(): void {
    localStorage.removeItem(DEVICE_ID_KEY);
  }
};
