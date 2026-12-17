import test from "node:test";
import assert from "node:assert/strict";
import { executiveCheck } from "./executive.ts";
import type { ProAction } from "../../lib/predict-types.ts";

function action(check: string, outcome?: string): ProAction {
  return {
    title: "Тест",
    action: "Изменение",
    expected_lift: "",
    priority: {
      check,
      outcome,
      impact: "high",
      effort: "medium",
      owner: "Редактор",
      evidence: "Наблюдение",
    },
  };
}

test("translates saved shopping checks without losing the comparison or the speed target", () => {
  const cases = [
    action("доля add_to_cart из блока популярных / просмотры блока на mobile > базовой недели"),
    action("клики по основной кнопке баннера / сессии и add_to_cart / сессии в A/B"),
    action("lab LCP <2 с на mobile и desktop; add_to_cart / session без падения страниц каталога"),
  ];
  const checks = cases.map((item) => executiveCheck(item, "ru"));
  assert.doesNotMatch(JSON.stringify(checks), /add_to_cart|mobile|desktop|session|LCP|A\/B|[<>]/i);
  assert.match(checks[0].detail, /телефоне.*неделю/);
  assert.match(checks[1].detail, /кнопку баннера.*корзину/);
  assert.match(checks[2].detail, /телефоне и компьютере.*менее чем за 2 с.*каталоге.*корзину/);
  assert.doesNotMatch(executiveCheck(action("lab LCP on mobile"), "en").detail, /2 seconds/);
});

test("preserves the business question and plain-language check for new reports", () => {
  const question = "Помогает ли подсказка?";
  const detail = "Сравните долю заказов в двух версиях.";
  assert.deepEqual(executiveCheck(action(detail, question), "ru"), { question, detail });
});
