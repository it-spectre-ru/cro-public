import {
  ArrowDownRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  CircleCheck,
  Globe2,
  GraduationCap,
  Layers3,
  ShoppingBag,
  Smartphone,
} from "lucide-react";
import { STEP_MESSAGES } from "@/lib/predict-types";
import { APP_RELEASE } from "@/lib/version";
import { FunnelExample } from "./funnel-example";
import type { AuditForm } from "./use-page-audit";

const EXAMPLES = [
  {
    name: "Интернет-магазин",
    domain: "allbirds.com",
    url: "https://www.allbirds.com",
    icon: ShoppingBag,
  },
  { name: "B2B SaaS", domain: "linear.app", url: "https://linear.app", icon: Layers3 },
  { name: "Мобильный сервис", domain: "calm.com", url: "https://www.calm.com", icon: Smartphone },
  {
    name: "Онлайн-курсы",
    domain: "duolingo.com",
    url: "https://www.duolingo.com",
    icon: GraduationCap,
  },
] as const;

const CHECKS = [
  {
    title: "Первый экран",
    detail:
      "Понятно ли из заголовка и первого экрана, что вы предлагаете, кому это нужно и зачем посетителю остаться.",
  },
  {
    title: "Доверие к предложению",
    detail:
      "Видит ли посетитель доказательства ваших слов — отзывы клиентов, примеры работ или конкретные результаты.",
  },
  {
    title: "Призыв к действию",
    detail:
      "Заметна ли основная кнопка, понятно ли, что произойдёт после нажатия, и сколько полей нужно заполнить.",
  },
  {
    title: "Технические сигналы",
    detail:
      "Какие особенности загрузки страницы могут помешать посетителю. Если данных для оценки мало, это будет отмечено в отчёте.",
  },
];

function Brand() {
  return (
    <a
      className="audit-brand"
      href={import.meta.env.BASE_URL}
      aria-label="Первый экран — на главную"
    >
      <img src={`${import.meta.env.BASE_URL}favicon.svg`} width="35" height="35" alt="" />
      <span>Первый экран</span>
    </a>
  );
}

export function AuditHeader({ home = false }: { home?: boolean }) {
  return (
    <header className="audit-header" id="top">
      <div className="audit-wrap audit-header-inner">
        <div className="audit-identity">
          <Brand />
          <span className="audit-descriptor">AI-аудит конверсии</span>
        </div>
        {home && (
          <nav className="audit-nav" aria-label="Разделы страницы">
            <a href="#examples">Примеры</a>
            <a href="#method">
              Методика <ArrowDownRight size={15} aria-hidden="true" />
            </a>
          </nav>
        )}
      </div>
    </header>
  );
}

function UrlForm({ form }: { form: AuditForm }) {
  return (
    <div className="audit-entry">
      {form.paymentNote && (
        <p className="audit-payment-note" role="status">
          {form.paymentNote}
        </p>
      )}
      {form.phase === "confirming" ? (
        <p className="audit-pending" role="status">
          Подтверждаем оплату…
        </p>
      ) : form.phase === "loading" ? (
        <div className="audit-pending" role="status" aria-live="polite" aria-atomic="true">
          <div className="audit-pending-title">
            <strong>{STEP_MESSAGES[form.step - 1]}</strong>
            <span>Шаг {form.step} из 3</span>
          </div>
          <div className="audit-meter" aria-hidden="true">
            {STEP_MESSAGES.map((message, index) => (
              <span key={message} className={index + 1 <= form.step ? "is-filled" : undefined} />
            ))}
          </div>
          <p>{form.url.trim()}</p>
        </div>
      ) : (
        <form className="audit-form" onSubmit={form.submit} noValidate>
          <label htmlFor="page-url">Адрес страницы</label>
          <div className="audit-field-row">
            <div className="audit-address">
              <Globe2 size={19} aria-hidden="true" />
              <input
                ref={form.inputRef}
                id="page-url"
                name="url"
                type="url"
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="https://example.ru"
                value={form.url}
                onChange={form.changeUrl}
                aria-invalid={Boolean(form.inputError)}
                aria-describedby={
                  form.inputError ? "url-error" : form.serviceError ? "service-error" : undefined
                }
              />
            </div>
            <button type="submit" className="audit-submit">
              Проверить сайт <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
          {form.inputError && (
            <p className="audit-input-error" id="url-error" role="alert">
              {form.inputError}
            </p>
          )}
          {form.serviceError && (
            <div className="audit-service-error" id="service-error" role="alert">
              <strong>Не удалось собрать прогноз</strong>
              <p>{form.serviceError}</p>
            </div>
          )}
          <p className="audit-form-note">
            <CircleCheck size={16} aria-hidden="true" /> Бесплатно, без регистрации и карты
          </p>
        </form>
      )}
    </div>
  );
}

export function AuditLanding({ form }: { form: AuditForm }) {
  return (
    <div className="audit-home">
      <AuditHeader home />
      <main>
        <section className="audit-wrap audit-hero" aria-labelledby="audit-title">
          <div className="audit-intro">
            <h1 id="audit-title">
              Где ваш сайт <em>теряет заявки?</em>
            </h1>
            <p className="audit-lead">
              AI оценит первый экран лендинга и покажет, что мешает посетителям оставить заявку.
              Сравните прогноз конверсии с медианой вашей ниши.
            </p>
            <UrlForm form={form} />
          </div>
          <FunnelExample />
        </section>
        <section className="audit-examples" id="examples" aria-labelledby="examples-title">
          <div className="audit-wrap">
            <div className="audit-section-heading">
              <h2 id="examples-title">Попробуйте на примере</h2>
              <p>Выберите сайт, чтобы подставить его адрес в форму.</p>
            </div>
            <div className="audit-example-list">
              {EXAMPLES.map(({ name, domain, url, icon: Icon }) => (
                <button
                  type="button"
                  className="audit-example"
                  key={url}
                  disabled={form.phase !== "idle"}
                  onClick={() => form.chooseExample(url)}
                  aria-label={`Подставить адрес ${domain}, ${name}`}
                  aria-pressed={form.url === url}
                >
                  <Icon className="example-icon" size={23} strokeWidth={1.6} aria-hidden="true" />
                  <span className="example-label">
                    <strong>{name}</strong>
                    <span>{domain}</span>
                  </span>
                  {form.url === url ? (
                    <Check className="example-arrow" size={17} aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="example-arrow" size={17} aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="audit-wrap audit-method" id="method" aria-labelledby="method-title">
          <div className="audit-method-intro">
            <h2 id="method-title">Что проверяет аудит</h2>
            <p>
              В отчёте вы получите диапазон ожидаемой конверсии и разбор четырёх зон страницы.
              Ориентиры по нишам взяты из исследования 2 000 лендингов.
            </p>
            <a
              className="audit-study"
              href="https://web.archive.org/web/20260813220146/https://www.digitalapplied.com/blog/landing-page-conversion-study-2000-pages-tested-2026"
              target="_blank"
              rel="noreferrer"
            >
              Исследование Digital Applied (архив) <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
          <div className="audit-checks">
            {CHECKS.map(({ title, detail }, index) => (
              <details key={title} open={index === 0}>
                <summary>
                  {title}
                  <ChevronDown size={19} aria-hidden="true" />
                </summary>
                <p>{detail}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="audit-footer">
        <div className="audit-wrap audit-footer-inner">
          <div>
            <Brand />
            <span className="audit-release">{APP_RELEASE}</span>
          </div>
          <a className="audit-to-top" href="#top">
            Наверх <ArrowUp size={15} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
