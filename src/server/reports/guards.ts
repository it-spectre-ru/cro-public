export const mockup = /макет|визуализац|эскиз|mockup|preview|sketch/i;
export const intents = [
  /каталог|ассортимент|коллекци|catalog|browse|collection/i,
  /консультац|проконсульт|связаться|обсудить|звонок|перезвон|позвон|consult|contact|call|discuss/i,
  /рассчит|посчитат|расч[её]т|смет|стоимост|цен[ауые]|калькулят|quote|estimat|pric/i,
  mockup,
  /образец|образц|sample/i,
  /фактур|материал|finish|texture/i,
  /корзин|cart|basket/i,
  /купить|покупк|buy|purchase/i,
  /демо|демонстрац|demo/i,
  /запис|брони|book|appointment/i,
  /попроб|триал|trial|try/i,
  /регистр|аккаунт|sign.?up|account|register/i,
  /аудит|audit/i,
  /предложени|\bproposal\b|кп/i,
  /врем|слот|time/i,
  /товар|product/i,
  /возможност|feature/i,
];
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
function actionLabel(text: string) {
  return normalize(text)
    .replace(/(?:^| )\d+ (?:товар(?:а|ов)?|products?)(?= |$)/gu, "")
    .trim();
}

export function sameAction(a: string, b: string) {
  const left = actionLabel(a);
  const right = actionLabel(b);
  return normalize(a) === normalize(b) || intents.some((re) => re.test(left) && re.test(right));
}

export function checkVocabulary(terms: string[], text: string) {
  for (const term of terms) {
    const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const suffix = ["SAL", "SQL", "демо", "demo"].includes(term) ? "(?![\\p{L}\\p{N}])" : "";
    if (new RegExp("(?<![\\p{L}\\p{N}])" + literal + suffix, "iu").test(text))
      throw Error("Forbidden terminology: " + term);
  }
}

export function editorialCopy(value: string) {
  return /следующий шаг|кнопк[аеиу]|\bCTA\b|next step|\bbutton\b/iu.test(value);
}

export function promiseMatches(subtitle: string, cta: string, model: string) {
  if (model === "ecommerce" && /каталог|catalog|^выбрать товар$|^choose a product$/i.test(cta))
    return true;
  return (
    (intents.some((re) => re.test(subtitle) && re.test(cta)) ||
      normalize(subtitle).includes(normalize(cta))) &&
    (!mockup.test(subtitle) || mockup.test(cta))
  );
}
export function unsupportedExperiment(text: string) {
  return /(?<![\p{L}])(?:поле|полей|поля|полями|форм[ауые]|формой|forms?|fields?)(?![\p{L}])/iu.test(
    text,
  );
}
