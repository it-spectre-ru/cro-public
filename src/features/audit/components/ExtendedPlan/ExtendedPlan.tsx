import type { Locale } from "@/i18n";
import type { buildProReportView } from "../../report";
import { styles } from "./styles";

type Props = { plan: NonNullable<ReturnType<typeof buildProReportView>>; locale: Locale };

export function ExtendedPlan({ plan, locale }: Props) {
  const audit = plan.extended;
  if (!audit) return null;
  const ru = locale === "ru";
  const levels = ru
    ? { high: "высокая", medium: "средняя", low: "низкая" }
    : { high: "high", medium: "medium", low: "low" };
  const missing = ru ? "нет данных" : "unavailable";
  return (
    <section className="audit-detail">
      <style>{styles}</style>
      <h3>{ru ? "Первый экран на ПК и телефоне" : "Desktop and mobile above the fold"}</h3>
      {audit.screens.length > 0 && (
        <>
          <div className="screens">
            {audit.screens.map((screen) => {
              const region = screen.regions[screen.focus];
              const name = screen.device === "desktop" ? (ru ? "ПК" : "Desktop") : ru ? "Телефон" : "Mobile";
              return (
                <figure key={screen.device}>
                  <b>
                    {name} · {screen.width} × {screen.height}
                  </b>
                  <details>
                    <summary>{ru ? "Исходный размер" : "Actual size"}</summary>
                  </details>
                  <div className="frame">
                    <div className="shot" style={{ width: screen.width }}>
                      <img alt={name} src={"data:image/jpeg;base64," + screen.jpeg} />
                      {region && (
                        <span
                          style={{
                            left: region.x * 100 + "%",
                            top: region.y * 100 + "%",
                            width: region.width * 100 + "%",
                            height: region.height * 100 + "%",
                          }}
                        />
                      )}
                    </div>
                  </div>
                  {region && (
                    <small>
                      {ru ? "В рамке" : "Highlighted"} · {region.text}
                    </small>
                  )}
                  <figcaption>{screen.observation}</figcaption>
                  <b>
                    LCP{" "}
                    {screen.lcpMs === null
                      ? missing
                      : (screen.lcpMs / 1000).toLocaleString(locale) + (ru ? " с" : " s")}{" "}
                    · CLS{" "}
                    {screen.cls === null
                      ? missing
                      : screen.cls.toLocaleString(locale, { maximumFractionDigits: 4 })}
                  </b>
                </figure>
              );
            })}
          </div>
          <small>
            {ru
              ? "Один лабораторный запуск Chromium через прокси с ограничением ресурсов и эмуляцией телефона. LCP показывает, как долго посетитель ждёт крупнейший видимый элемент. CLS измеряет сдвиги вёрстки за время наблюдения. Из-за сдвигов можно промахнуться по кнопке. Сверьте замеры с данными реальных посетителей."
              : "One resource-limited Chromium run through a proxy with mobile emulation. LCP measures the wait for the largest visible element. CLS tracks layout shifts during capture that could cause missed taps. Verify with real visitor data."}
          </small>
        </>
      )}
      {audit.screens.length < 2 && (
        <p>
          {ru
            ? "Не удалось получить оба снимка. Сравнение устройств недоступно."
            : "Both captures are required for a device comparison. At least one was unavailable."}
        </p>
      )}
      {audit.comparison && <p>{audit.comparison}</p>}
      <h3>{ru ? "Заголовок и кнопка для проверки" : "Headline and button tests"}</h3>
      {audit.variants.map((pair, i) => (
        <article key={i}>
          <p>{pair.evidence}</p>
          <div className="pair">
            <b>{pair.headline}</b>
            <br />
            {ru ? "Кнопка" : "Button"} · {pair.cta}
          </div>
        </article>
      ))}
      <h3>{ru ? "Матрица приоритетов" : "Priority matrix"}</h3>
      <small>
        {ru
          ? "Влияние на конверсию и ожидаемый прирост — гипотезы для проверки."
          : "Impact and lift are hypotheses to test."}
      </small>
      {plan.actionItems.map(
        ({ priority, title, action, expectedLift }, i) =>
          priority && (
            <article key={i}>
              <p>{priority.evidence}</p>
              <b>
                {i + 1}. {title}
              </b>
              {title !== action && <p>{action}</p>}
              <div className="rating">
                <span>
                  {ru ? "Сила влияния" : "Impact"} · {levels[priority.impact]}
                </span>
                <span>
                  {ru ? "Сложность" : "Effort"} · {levels[priority.effort]}
                </span>
                <span>{priority.owner}</span>
              </div>
              <p>
                {ru ? "Проверка" : "Check"} · {priority.check}
              </p>
              {expectedLift && (
                <small>
                  {ru ? "Гипотеза" : "Hypothesis"} · {expectedLift}
                </small>
              )}
            </article>
          ),
      )}
    </section>
  );
}
