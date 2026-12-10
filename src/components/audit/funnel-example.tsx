import { useState, type ChangeEvent } from "react";
import { ChevronDown } from "lucide-react";
import { formatMedian, NICHE_MEDIANS, type BenchmarkNiche } from "@/lib/niche-medians";

const NICHES = {
  shop: { name: "Интернет-магазин", outcome: "в корзину", action: "Добавление в корзину" },
  saas: { name: "B2B SaaS", outcome: "на демо или пробу", action: "Демо или пробный доступ" },
  services: { name: "B2B-услуги", outcome: "обращений", action: "Обращение в компанию" },
  leads: { name: "Сбор заявок", outcome: "заявок", action: "Отправка заявки" },
  webinar: { name: "Вебинар", outcome: "регистраций", action: "Регистрация на вебинар" },
} satisfies Record<BenchmarkNiche, { name: string; outcome: string; action: string }>;

const VISITS = 1000;

function useFunnelExample() {
  const [niche, setNiche] = useState<BenchmarkNiche>("shop");
  function changeNiche(event: ChangeEvent<HTMLSelectElement>) {
    setNiche(event.target.value as BenchmarkNiche);
  }
  return {
    niche,
    changeNiche,
    example: NICHES[niche],
    rate: formatMedian(niche),
    conversions: Math.round((VISITS * NICHE_MEDIANS[niche]) / 100),
  };
}

export function FunnelExample() {
  const { niche, changeNiche, example, rate, conversions } = useFunnelExample();
  return (
    <figure className="funnel-plate" aria-labelledby="funnel-title">
      <div className="funnel-heading">
        <h2 id="funnel-title">Пример воронки</h2>
        <div className="niche-select">
          <select aria-label="Ниша для примера воронки" value={niche} onChange={changeNiche}>
            {Object.entries(NICHES).map(([id, option]) => (
              <option value={id} key={id}>
                {option.name}
              </option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </div>
      </div>
      <div className="funnel-plot">
        <img
          className="funnel-object"
          src={`${import.meta.env.BASE_URL}images/conversion-funnel.webp`}
          width="1120"
          height="1000"
          alt=""
        />
        <div className="funnel-note funnel-note-in">
          <strong>1 000</strong>
          <span>посещений</span>
        </div>
        <div className="funnel-note funnel-note-out" key={niche}>
          <strong>{conversions}</strong>
          <span>{example.outcome}</span>
        </div>
      </div>
      <figcaption className="funnel-caption" aria-live="polite" aria-atomic="true">
        <span className="funnel-rate" key={niche}>
          {rate}
          <small>%</small>
        </span>
        <span className="funnel-key">
          <strong>Медиана конверсии</strong>
          <span>{example.action}</span>
        </span>
        <span className="sr-only">Целевых действий на тысячу посещений — {conversions}.</span>
      </figcaption>
    </figure>
  );
}
