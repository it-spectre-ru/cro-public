import { Component, type ReactNode, type FormEventHandler } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUp, ArrowRight, Info, Check, FlaskConical } from "lucide-react";
import { resolveLocale } from "@/i18n";
import { Button, Field, Status } from "@/ui";
import { useNicheCatalog } from "../../hooks/useNicheCatalog";
import { useNicheSelection } from "../../hooks/useNicheSelection";
import { useAuditComparison, useStickyAudit, useImageStatus } from "../../hooks/useAuditComparison";
import type { Niche } from "../../nicheSchema";
import { Preview, Grid, Review, Metrics, Stage, Sticky, Skeleton } from "./styles";

type AuditFields = {
  url: string;
  changeUrl: (value: string) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  clientError: string | null;
};

class PreviewBoundary extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function AuditPreview(props: AuditFields) {
  const { t, i18n } = useTranslation("audit");
  const locale = resolveLocale(i18n.language);
  const items = useNicheCatalog(locale);
  const fallback = (
    <p role="alert">
      {t("preview.error")} <a href="#page-url">{t("preview.manual")}</a>
    </p>
  );
  return (
    <Preview aria-labelledby="audit-preview-title">
      <h2 id="audit-preview-title">{t("preview.title")}</h2>
      <PreviewBoundary key={locale} fallback={fallback}>
        {items === null ? (
          fallback
        ) : items ? (
          <Catalog items={items} {...props} />
        ) : (
          <>
            <noscript>{t("preview.nojs")}</noscript>
            <Skeleton role="status" aria-label={t("preview.loading")}>
              <Grid>
                {Array.from({ length: 16 }, (_, i) => (
                  <span key={i} />
                ))}
              </Grid>
              <div />
            </Skeleton>
          </>
        )}
      </PreviewBoundary>
    </Preview>
  );
}

function Catalog({ items, ...props }: AuditFields & { items: Niche[] }) {
  const { t, i18n } = useTranslation("audit");
  const { grid, selected, select, move, change } = useNicheSelection(items);
  const { sticky, field, focus } = useStickyAudit(selected.slug);
  const short: Record<string, string> =
    i18n.language === "ru"
      ? {
          "08": "Заводы",
          "09": "Стройка",
          "10": "Услуги",
          "12": "Энергетика",
          "13": "Медиа",
          "15": "Приложения",
        }
      : {
          "08": "Industry",
          "09": "Building",
          "10": "Services",
          "12": "Green",
          "13": "Media",
          "15": "Apps",
        };
  return (
    <>
      <p id="niche-title">{t("preview.pick")}</p>
      <Grid role="tablist" aria-labelledby="niche-title" ref={grid}>
        {items.map(({ code, name, slug, icon }, i) => (
          <button
            key={slug}
            id={"niche-" + slug}
            role="tab"
            aria-label={code + " " + name}
            aria-selected={slug === selected.slug}
            aria-pressed={slug === selected.slug}
            aria-controls="niche-panel"
            tabIndex={slug === selected.slug ? 0 : -1}
            onClick={() => select(slug)}
            onKeyDown={(e) => move(e, i)}
          >
            <small>{code}</small>
            <img
              width={19}
              height={19}
              alt=""
              src={
                import.meta.env.BASE_URL +
                "images/emoji/" +
                icon.codePointAt(0)?.toString(16) +
                ".svg"
              }
            />
            {short[code] ?? name}
          </button>
        ))}
      </Grid>
      <div role="tabpanel" id="niche-panel" tabIndex={0} aria-labelledby={"niche-" + selected.slug}>
        <Comparison key={selected.slug} niche={selected} change={change} />
        <form onSubmit={props.onSubmit} noValidate>
          <input type="hidden" name="niche" value={selected.slug} />
          <input type="hidden" name="utm_content" value={selected.slug + "_niche_example"} />
          <label htmlFor="niche-url">{t("urlLabel")}</label>
          <Field
            id="niche-url"
            name="url"
            type="url"
            autoComplete="url"
            ref={field}
            placeholder={t("urlPlaceholder")}
            value={props.url}
            onChange={(e) => props.changeUrl(e.currentTarget.value)}
            aria-invalid={Boolean(props.clientError)}
            aria-describedby={props.clientError ? "niche-error" : undefined}
          />
          {props.clientError && (
            <Status role="alert" id="niche-error">
              {props.clientError}
            </Status>
          )}
          <Button type="submit">
            {selected.auditExample.ctaText}
            <ArrowRight size={17} />
          </Button>
        </form>
      </div>
      {sticky && (
        <Sticky>
          <Button type="button" onClick={focus}>
            {selected.auditExample.ctaText}
            <ArrowRight size={17} />
          </Button>
        </Sticky>
      )}
    </>
  );
}

function Comparison({ niche, change }: { niche: Niche; change: () => void }) {
  const { t, i18n } = useTranslation("audit");
  const { slug, medians: m, auditExample: a } = niche;
  const { visual, after, compare, begin, end, active, highlight, info, setInfo } =
    useAuditComparison(slug);
  const pct = new Intl.NumberFormat(i18n.language, { minimumFractionDigits: 1 });
  return (
    <Review>
      <header>
        <strong>{niche.name}</strong>
        <button onClick={change}>
          <ArrowUp size={15} />
          {t("preview.change")}
        </button>
      </header>
      <small>
        Convertly · {a.badge} · {t("preview.demo")}
      </small>
      <h3 aria-live="polite">{a.siteContext}</h3>
      <Metrics>
        <div
          onMouseLeave={() => setInfo(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setInfo(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setInfo(false);
          }}
        >
          <button
            onMouseEnter={() => {
              if (matchMedia("(hover:hover)").matches) setInfo(true);
            }}
            onClick={() => setInfo(true)}
            aria-expanded={info}
            aria-controls="niche-note"
          >
            {t("preview.median")} <Info size={15} />
          </button>
          {info && (
            <aside id="niche-note">
              {m.sourceNote}{" "}
              <a
                href={
                  import.meta.env.BASE_URL + m.methodologyUrl.slice(1) + "?lang=" + i18n.language
                }
                target="_blank"
                rel="noopener"
              >
                {t("preview.method")}
              </a>
            </aside>
          )}
          <b>{pct.format(m.crMedianPct)}%</b>
        </div>
        <div>
          {t("preview.top")}
          <b>{pct.format(m.crTopQuartilePct)}%</b>
        </div>
        <div>
          {t("preview.target")}
          <strong>{m.targetAction}</strong>
        </div>
      </Metrics>
      <div ref={visual} onTouchStart={begin} onTouchEnd={end}>
        <div className="switch" role="group" aria-label={t("preview.compare")}>
          <button aria-pressed={!after} onClick={() => compare(false)}>
            {t("preview.before")}
          </button>
          <button aria-pressed={after} onClick={() => compare(true)}>
            {t("preview.fixLabel")}
          </button>
        </div>
        <Mockup key={String(after)} example={a} after={after} highlight={highlight} />
        <small style={{ visibility: after ? "hidden" : "visible" }}>{t("preview.hint")}</small>
      </div>
      <h4>{t("preview.changes")}</h4>
      <ol>
        {a.issues.map((issue) => (
          <li
            id={"issue-" + issue.id}
            key={issue.id}
            tabIndex={-1}
            data-active={active === issue.id}
          >
            <strong>
              <span>{issue.id}</span>
              {issue.element}
            </strong>
            <p>{issue.problem}</p>
            <p>
              <Check size={17} />
              {issue.fix}
            </p>
          </li>
        ))}
      </ol>
      <footer>
        <h4>
          <FlaskConical size={17} />
          {t("preview.effectLabel")}
        </h4>
        <p>{a.hypothesis.summary}</p>
        <p>{a.hypothesis.expectedMetric}</p>
      </footer>
    </Review>
  );
}

function Mockup({
  example,
  after,
  highlight,
}: {
  example: Niche["auditExample"];
  after: boolean;
  highlight: (id: number) => void;
}) {
  const { t } = useTranslation("audit");
  const { status, failed, loaded } = useImageStatus();
  return (
    <Stage
      style={{ aspectRatio: example.imageAspect }}
      data-portrait={example.imageAspect === "9/16"}
      aria-busy={status === "loading"}
    >
      {status === "error" ? (
        <p>{t("preview.missing")}</p>
      ) : (
        <img
          loading="lazy"
          decoding="async"
          alt={example.siteContext + " · " + t(after ? "preview.fixLabel" : "preview.before")}
          src={
            import.meta.env.BASE_URL + (after ? example.afterImage : example.beforeImage).slice(1)
          }
          onLoad={loaded}
          onError={failed}
        />
      )}
      {status === "ready" &&
        !after &&
        example.issues.map(({ id, x, y, element }) => (
          <button
            key={id}
            style={{ left: x + "%", top: y + "%" }}
            aria-label={id + " · " + element}
            aria-controls={"issue-" + id}
            onClick={() => highlight(id)}
          >
            <span>{id}</span>
          </button>
        ))}
    </Stage>
  );
}
