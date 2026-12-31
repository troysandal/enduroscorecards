function isTruthy(value: string | undefined): boolean {
  if (!value) {
    return false;
  }
  return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase());
}

export const config = Object.freeze({
  enableScanner: isTruthy(import.meta.env.VITE_ENABLE_CARD_SCANNER),
});
