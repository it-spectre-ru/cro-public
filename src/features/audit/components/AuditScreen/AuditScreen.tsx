import { BlackHoleHero } from "../BlackHoleHero";
import { ReportComparison } from "../ReportComparison";
import type { ReportDeliveryOptions, ReportOffer } from "@/lib/predict-types";
import { useTranslation } from "react-i18next";
import {
  ShieldCheck,
  ArrowUpRight,
  ArrowUp,
  AlertCircle,
  ArrowRight,
  ArrowUpLeft,
  Link2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ClearAddress } from "../ClearAddress";

import { Button, Status } from "@/ui";
import { useAuditScreen, useProgressBar, useLeadFlow } from "@features/audit/hooks";
import { AuditPreview } from "../AuditPreview";
import { AuditReport } from "../AuditReport";
import { examples } from "./constants";
import {
  ReportPlaceholder,
  ExampleButton,
  ExampleGrid,
  ExampleIcon,
  Examples,
  FieldLabel,
  Form,
  FormFields,
  Headline,
  InputWrap,
  Intro,
  Lead,
  Message,
  Page,
  Progress,
  ProgressHeading,
  ProgressTrack,
  Hero,
  Submit,
  SubmitNote,
  UrlField,
} from "./styles";

function AnalysisProgress({
  cancel,
  step,
  label,
}: Pick<ReturnType<typeof useAuditScreen>["analysis"], "step" | "label"> & { cancel: () => void }) {
  const { t } = useTranslation("audit");
  const { track, percent } = useProgressBar(step);

  return (
    <Progress>
      <ProgressHeading>
        <span role="status">{label}</span>
        <strong aria-hidden="true">{percent}%</strong>
      </ProgressHeading>
      <ProgressTrack ref={track} value={percent} aria-label={t("progress")} />
      <Button type="button" variant="ghost" onClick={cancel}>
        {t("cancel")}
      </Button>
    </Progress>
  );
}

export function AuditScreen({
  offer,
  delivery,
}: {
  offer: ReportOffer;
  delivery: ReportDeliveryOptions;
}) {
  const { t } = useTranslation("audit");
  const {
    headline,
    headlineAccent,
    intro,
    url,
    attribution,
    returning,
    restoring,
    items,
    selectedNiche,
    home,
    sampleLink,
    cancelAudit,
    retry,
    clearUrl,
    changeUrl,
    selectExample,
    phase,
    report,
    pro,
    confirming,
    payNote,
    analysis,
    serverError,
    clientError,
    nicheError,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  } = useAuditScreen();
  const flow = useLeadFlow(phase === "loading" || phase === "done" || restoring);

  return (
    <Page data-floating={phase === "done" && !pro}>
      <SiteHeader home={home} />

      {restoring ? (
        <ReportPlaceholder role="status">
          <span>{confirming ? t("confirmingPayment") : t("loadingReport")}</span>
          <div />
          <div />
          <div />
        </ReportPlaceholder>
      ) : phase === "done" && report?.public_report ? (
        <AuditReport
          delivery={delivery}
          report={report}
          resultRef={resultRef}
          pro={pro}
          onReset={reset}
          onUnlocked={unlockReport}
        />
      ) : (
        <>
          <Hero>
            <BlackHoleHero leads={flow.leads} isPausedByCTA={flow.paused} enableClickBurst />
            <div>
              <Intro aria-labelledby="audit-title">
                <Headline id="audit-title">
                  {headline} <span>{headlineAccent}</span>
                </Headline>
                <Lead>{intro}</Lead>
              </Intro>

              {payNote && <Message role="status">{payNote}</Message>}

              <Form onSubmit={onSubmit} noValidate>
                {attribution && <input type="hidden" name="niche_slug" value={attribution} />}
                {phase === "loading" ? (
                  <AnalysisProgress
                    cancel={cancelAudit}
                    step={analysis.step}
                    label={analysis.label}
                  />
                ) : (
                  <>
                    {selectedNiche && (
                      <a
                        className="mb-1 inline-flex min-h-11 flex-wrap items-center gap-x-1 text-sm"
                        href="#niche-title"
                      >
                        {t("nicheLabel")} · <strong>{selectedNiche.name}</strong> ·{" "}
                        <span className="underline">{t("preview.change")}</span>
                      </a>
                    )}
                    <FormFields>
                      <FieldLabel htmlFor="page-url">{t("urlLabel")}</FieldLabel>
                      <InputWrap>
                        <Link2 size={21} aria-hidden="true" />
                        <UrlField
                          ref={inputRef}
                          id="page-url"
                          name="url"
                          type="url"
                          inputMode="url"
                          autoComplete="url"
                          spellCheck={false}
                          placeholder={t("urlPlaceholder")}
                          value={url}
                          aria-invalid={Boolean(clientError)}
                          aria-describedby={clientError ? "url-error" : undefined}
                          onChange={(event) => changeUrl(event.currentTarget.value)}
                        />
                        {url && <ClearAddress onClear={clearUrl} />}
                      </InputWrap>
                      {clientError && (
                        <Status role="alert" id="url-error">
                          {clientError}
                        </Status>
                      )}
                      <Submit type="submit" {...flow.events}>
                        {t("submit")} <ArrowRight size={17} aria-hidden="true" />
                      </Submit>
                      <SubmitNote>
                        <span>
                          <ShieldCheck size={16} aria-hidden />
                          {t("noCardRequired")}
                        </span>
                        <a href={sampleLink}>
                          {t("sampleLink")} <ArrowUpRight size={16} aria-hidden />
                        </a>
                      </SubmitNote>
                    </FormFields>
                  </>
                )}
              </Form>
            </div>
          </Hero>

          {serverError && (
            <Message role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <strong>{t("predictionFailed")}</strong>
                <p>{serverError}</p>
                <Button type="button" onClick={retry} variant="ghost">
                  {t("retry")}
                </Button>
              </div>
            </Message>
          )}

          {(phase === "idle" || returning) && !confirming && (
            <div inert={phase === "loading"}>
              <AuditPreview
                items={items}
                url={url}
                changeUrl={changeUrl}
                onSubmit={onSubmit}
                clientError={nicheError}
              />
              <ReportComparison offer={offer} sampleLink={sampleLink} />
              <Examples aria-labelledby="examples-title">
                <h2 id="examples-title">{t("examples")}</h2>
                <p id="examples-hint">{t("examplesHint")}</p>
                <ExampleGrid>
                  {examples.map(({ label, host, url: exampleUrl, tone, Icon }) => (
                    <ExampleButton
                      key={exampleUrl}
                      aria-describedby="examples-hint"
                      type="button"
                      onClick={() => selectExample(exampleUrl)}
                    >
                      <ExampleIcon data-tone={tone}>
                        <Icon size={16} aria-hidden="true" />
                        <ArrowUpLeft size={18} aria-hidden="true" />
                      </ExampleIcon>
                      <span>
                        <strong>{host}</strong>
                        <small>{t(label)}</small>
                      </span>
                    </ExampleButton>
                  ))}
                </ExampleGrid>
                <a href="#page-url">
                  <ArrowUp size={18} />
                  {t("enterUrl")}
                </a>
              </Examples>
            </div>
          )}
        </>
      )}
    </Page>
  );
}
