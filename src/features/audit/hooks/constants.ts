export const STATUS_STEPS = [
  { at: 0, text: "Сканирование структуры первого экрана..." },
  { at: 3, text: "Сопоставление элементов с 600+ воронками ниши..." },
  { at: 6, text: "Расчет математической модели конверсии..." },
  { at: 9, text: "Финализируем персональный расчет... Почти готово" },
] as const;

export const ANALYSIS_PROGRESS_INTERVAL_MS = 100;
export const ANALYSIS_FINISH_DELAY_MS = 350;
export const COUNT_UP_DURATION_MS = 380;
export const PAYMENT_STATUS_INTERVAL_MS = 4000;
export const PAYMENT_RESTORE_ATTEMPTS = 15;
export const PAYMENT_RESTORE_INTERVAL_MS = 3000;
