import { benchmarks, getSegment } from "@/lib/benchmarks";
import type { Brief } from "@/lib/predict-types";
import type { Locale } from "@/i18n";

export function Briefing({
  brief,
  first,
  locale,
  forecast,
}: {
  brief: Brief;
  first?: string;
  locale: Locale;
  forecast?: string;
}) {
  const ru = locale === "ru";
  const segment = getSegment(brief.segment);
  const reference = segment && benchmarks[segment];
  return (
    <>
      <section className="executive">
        <h3>{ru ? "Резюме для руководителя" : "Executive summary"}</h3>
        <b>{ru ? "Цель" : "Goal"}</b>
        <p>{brief.goal}</p>
        <b>{ru ? "Главный вывод" : "Key finding"}</b>
        <p>{brief.finding}</p>
        {first && (
          <div className="pair">
            <b>{ru ? "Первый тест" : "First test"}</b>
            <p>{first}</p>
          </div>
        )}
        <b>{ru ? "Как оценить результат" : "Success criteria"}</b>
        <p>{brief.metric}</p>
      </section>
      <h3>{ru ? "Первый экран и ключевые блоки" : "First screen and key sections"}</h3>
      {brief.blocks.map((block, i) => (
        <article key={i}>
          <b>
            0{i + 1} · {block.title}
          </b>
          <p>{block.evidence}</p>
          <p>{block.friction}</p>
          <div className="pair">
            <b>{ru ? "Вариант для теста" : "Test idea"}</b>
            <p>{block.example}</p>
          </div>
        </article>
      ))}
      <article>
        <h3>{ru ? "Сравнение с топ-10% ниши" : "Industry comparison · top 10%"}</h3>
        {reference ? (
          <>
            <b>{reference[locale]} · Shopify</b>
            <p>
              {ru
                ? "Доля сеансов хотя бы с одним добавлением в корзину"
                : "Share of sessions with at least one add to cart"}
            </p>
            <div className="bench">
              <div>
                {ru ? "Медиана" : "Median"}
                <strong>{reference.median.toLocaleString(locale)}%</strong>
              </div>
              <div>
                {ru ? "Порог топ-10%" : "Top 10% threshold"}
                <strong>{reference.p90}%</strong>
              </div>
            </div>
            <p>
              {forecast
                ? (ru ? "Прогноз страницы" : "Page forecast") + " · " + forecast + ". "
                : ""}
              {ru
                ? "Ориентиры охватывают все сеансы магазина за 90 дней. Чтобы оценить разрыв, вычтите фактическую долю по магазину из порога топ-10%. По одной странице место магазина определить нельзя."
                : "These benchmarks cover all store sessions over 90 days. Subtract your actual store-wide rate from the top 10% threshold to find the gap in percentage points. A single page cannot establish a store ranking."}
            </p>
            <small>
              <a href={"https://www.littledata.io/benchmarks/" + segment}>Littledata</a> ·{" "}
              {reference.stores} {ru ? "магазинов" : "stores"} · 14.09–12.12.2026
            </small>
          </>
        ) : (
          <p>
            {ru
              ? "Для этой цели и отрасли нет сопоставимых данных о топ-10%. Верхняя граница прогноза относится только к странице. Для внутреннего сравнения возьмите 90-й перцентиль конверсии страниц с той же целью и источником трафика."
              : "No comparable top 10% benchmark is available for this goal and industry. The forecast range applies to this page only. For an internal comparison, use the 90th percentile across pages with the same goal and traffic source."}
          </p>
        )}
      </article>
    </>
  );
}
