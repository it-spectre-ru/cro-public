import { Tabs, TabsTrigger, TabsContent, TabsList, InfoPopover, Hint } from "@/ui/reui";
import { ClearAddress } from "../ClearAddress";
import { nicheIcons } from "./constants";
import { Component, type ReactNode, type FormEventHandler } from "react";
import { useTranslation } from "react-i18next";
import { ArrowUp, ArrowRight, Info, Check, FlaskConical } from "lucide-react";
import { resolveLocale } from "@/i18n";
import { Button, Field, Status } from "@/ui";
import {
  useNicheSelection,
  useAuditComparison,
  useStickyAudit,
  useImageStatus,
} from "@features/audit/hooks";
import { featuredNicheSlugs } from "@/lib/niches/constants";
import type { Niche } from "@/lib/niches/schema";
import { Preview, Grid, GridPlaceholder, Review, Metrics, Stage, Sticky, Skeleton } from "./styles";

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

export function AuditPreview({
  items,
  ...props
}: AuditFields & { items: Niche[] | null | undefined }) {
  const { t, i18n } = useTranslation("audit");
  const locale = resolveLocale(i18n.language);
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
              <GridPlaceholder>
                {featuredNicheSlugs.map((slug) => (
                  <span key={slug} />
                ))}
              </GridPlaceholder>
              <div />
            </Skeleton>
          </>
        )}
      </PreviewBoundary>
    </Preview>
  );
}

function Catalog({ items, ...props }: AuditFields & { items: Niche[] }) {
  const { t } = useTranslation("audit");
  const { grid, choices, selected, select, move, change } = useNicheSelection(items);
  const { sticky, field, focus, clear } = useStickyAudit(selected.slug, props.changeUrl);
  return (
    <>
      <p id="niche-title">{t("preview.pick")}</p>
      <Tabs value={selected.slug} activationMode="manual" onValueChange={select}>
        <Grid aria-labelledby="niche-title" ref={grid}>
          {choices.map(({ label, slug }, i) => {
            const Icon = nicheIcons[slug];
            return (
              <TabsTrigger key={slug} value={slug} onKeyDown={(e) => move(e, i)}>
                <Icon size={18} aria-hidden />
                {label}
              </TabsTrigger>
            );
          })}
        </Grid>
        <TabsContent value={selected.slug}>
          <Comparison key={selected.slug} niche={selected} change={change} />
          <form onSubmit={props.onSubmit} noValidate>
            <input type="hidden" name="niche" value={selected.slug} />
            <input type="hidden" name="utm_content" value={selected.slug + "_niche_example"} />
            <label htmlFor="niche-url">{t("urlLabel")}</label>
            <div className="relative">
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
              {props.url && <ClearAddress onClear={clear} />}
            </div>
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
        </TabsContent>
      </Tabs>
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
  const { visual, after, compare, begin, end, active, highlight } = useAuditComparison(slug);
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
        <div>
          <InfoPopover
            trigger={
              <button type="button">
                {t("preview.median")} <Info size={15} />
              </button>
            }
          >
            {m.sourceNote}
            <a
              href={
                import.meta.env.BASE_URL +
                m.methodologyUrl.slice(1) +
                "?lang=" +
                i18n.language +
                "&niche=" +
                slug
              }
              target="_blank"
              rel="noopener"
            >
              {t("preview.method")} ↗
            </a>
          </InfoPopover>
          <b>{pct.format(m.crMedianPct)}%</b>
        </div>
        <div>
          <Hint label={t("preview.quartileHint")}>
            <button type="button">
              {t("preview.top")} <Info size={15} />
            </button>
          </Hint>
          <b>{pct.format(m.crTopQuartilePct)}%</b>
        </div>
        <div>
          {t("preview.target")}
          <strong>{m.targetAction}</strong>
        </div>
      </Metrics>
      <div className="visual" ref={visual} onTouchStart={begin} onTouchEnd={end}>
        <Tabs
          value={after ? "after" : "before"}
          onValueChange={(value) => compare(value === "after")}
        >
          <TabsList className="switch" aria-label={t("preview.compare")}>
            <TabsTrigger value="before">{t("preview.before")}</TabsTrigger>
            <TabsTrigger value="after">{t("preview.fixLabel")}</TabsTrigger>
          </TabsList>
          <TabsContent value={after ? "after" : "before"}>
            <Mockup
              key={String(after)}
              example={a}
              after={after}
              active={active}
              highlight={highlight}
            />
          </TabsContent>
        </Tabs>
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
  active,
  highlight,
}: {
  example: Niche["auditExample"];
  after: boolean;
  active?: number;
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
            data-active={active === id}
            onClick={() => highlight(id)}
          >
            <span>{id}</span>
          </button>
        ))}
    </Stage>
  );
}
