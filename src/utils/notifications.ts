export const notify = {
  info(key: string): void {
    ui.notifications?.info(key, {
      localize: true,
    });
  },

  success(key: string): void {
    ui.notifications?.success(key, {
      localize: true,
    });
  },

  warn(key: string): void {
    ui.notifications?.warn(key, {
      localize: true,
    });
  },

  error(key: string): void {
    ui.notifications?.error(key, {
      localize: true,
    });
  },
};
