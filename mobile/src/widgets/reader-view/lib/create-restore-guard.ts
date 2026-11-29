export type RestoreGuard = {
  accepts: (position: number) => boolean;
};

export function createRestoreGuard(restoringTo: number | null): RestoreGuard {
  let restored = restoringTo === null;

  return {
    accepts(position) {
      if (restored) {
        return true;
      }
      if (restoringTo !== null && position >= restoringTo) {
        restored = true;
        return true;
      }
      return false;
    },
  };
}
