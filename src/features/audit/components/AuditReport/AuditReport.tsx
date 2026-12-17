import { ExtendedPlan } from "../ExtendedPlan";
import { SaveReport } from "../SaveReport";
import { resolveLocale } from "@/i18n";
import { Trans, useTranslation } from "react-i18next";
import { memo, type RefObject } from "react";
import { ArrowLeft, ArrowRight, Check, Gauge } from "lucide-react";
import type { PredictResponse, ProReport, ReportDeliveryOptions } from "@/lib/predict-types";
import { Badge, Button, Range, Status } from "@/ui";
import { useAuditPayment, useAuditReport, useCountUp } from "@features/audit/hooks";
import { formatInt } from "../../utils";
import { planFeatures, trafficPresets } from "./constants";
import {
  BottomBar,
  Category,
  DownloadButton,
  FeatureList,
  Group,
  Loss,
  Metrics,
  OptionButton,
  Options,
  PayHint,
  PaymentPanel,
  ProActions,
  ProItem,
  ProPlan,
  ReportSection,
  Row,
  SectionTitle,
  Summary,
  SummaryBody,
  Toolbar,
  TrafficControls,
  TrafficIcon,
  TrafficPanel,
  TrafficTitle,
  TransferDetails,
  VisitField,
  Zone,
  ZoneList,
} from "./styles";

const AnimatedLossCount = memo(function AnimatedLossCount({ count }: { count: number }) {
  const { i18n } = useTranslation("report");
  const animated = useCountUp(count);
  return <span>{formatInt(animated, resolveLocale(i18n.language))}</span>;
});

type AuditReportProps = {
  report: PredictResponse;
  delivery: ReportDeliveryOptions;
  resultRef: RefObject<HTMLElement | null>;
  onReset: () => void;
  pro: ProReport | null;
  onUnlocked: (report: ProReport, auditId: string, downloadUrl: string) => void;
};

export function AuditReport({ report, delivery, resultRef, onReset, pro, onUnlocked }: AuditReportProps) {
  const { t } = useTranslation("report");
  const {
    viewModel,
    proView,
    previewImage,
    hidePreviewImage,
    loss,
    visitsRaw,
    numericVisits,
    sliderValue,
    updateVisits,
    offerLabel,
    locale,
    downloadUrl,
    printProPlan,
  } = useAuditReport(report, pro);
  const {
    gateMessage,
    paying,
    pstOrder,
    activeVariant,
    selectedVariantIdx,
    setSelectedVariantIdx,
    copiedField,
    checkingPayment,
    handleCheckout,
    handleCopy,
    closeOrder,
    checkPayment,
  } = useAuditPayment(report, pro, onUnlocked);

  if (!viewModel) return null;

  return (
    <ReportSection ref={resultRef} tabIndex={-1} aria-labelledby="audit-host">
      <Toolbar>
        <Button type="button" data-variant="text" onClick={onReset}>
          <ArrowLeft size={16} aria-hidden="true" /> {t("back")}
        </Button>
        <Category lang={viewModel.contentLocale}>{viewModel.categoryLabel}</Category>
      </Toolbar>

      <Summary>
        {previewImage && <img src={previewImage} alt="" onError={hidePreviewImage} />}
        <SummaryBody>
          <h1 id="audit-host">{viewModel.host}</h1>
          <Metrics>
            <div>
              <dt>{t("estimate")}</dt>
              <dd data-band={viewModel.band}>{viewModel.predictedDisplay}</dd>
            </div>
            <div>
              <dt>{t("potential")}</dt>
              <dd>
                {viewModel.rangeLowDisplay}–{viewModel.rangeHighDisplay}
              </dd>
            </div>
            {viewModel.nicheMedianDisplay && (
              <div>
                <dt>{t("benchmark")}</dt>
                <dd>{viewModel.nicheMedianDisplay}</dd>
              </div>
            )}
          </Metrics>
          <p>{viewModel.verdict}</p>
        </SummaryBody>
      </Summary>

      <Group aria-labelledby="diagnosis">
        {locale !== viewModel.contentLocale && <Status>{t("originalLanguage")}</Status>}
        <SectionTitle id="diagnosis">{t("diagnosis")}</SectionTitle>
        {report.public_report?.capture_status && (
          <Status>{t(`captureStatus.${report.public_report.capture_status}`)}</Status>
        )}
        <ZoneList>
          {viewModel.zones.map(({ id, title, view }) => (
            <Zone key={id}>
              <Row>
                <h3>{title}</h3>
                <Badge data-tone={view.tone} lang={viewModel.contentLocale}>
                  {view.label}
                </Badge>
              </Row>
              <p lang={viewModel.contentLocale}>{view.diagnosis}</p>
            </Zone>
          ))}
        </ZoneList>
      </Group>

      {report.report_id && !pro && (
        <SaveReport key={report.report_id} auditId={report.report_id} locale={locale} options={delivery} />
      )}

      <TrafficPanel as="section" aria-labelledby="traffic-title">
        <TrafficTitle>
          <TrafficIcon>
            <Gauge size={20} aria-hidden="true" />
          </TrafficIcon>
          <SectionTitle id="traffic-title">{t("traffic")}</SectionTitle>
        </TrafficTitle>

        <TrafficControls>
          <label htmlFor="monthly-visits">{t("visits")}</label>
          <VisitField
            id="monthly-visits"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="loss-amount"
            value={visitsRaw ? formatInt(numericVisits, locale) : ""}
            onChange={(event) => updateVisits(event.currentTarget.value)}
          />
          <Range
            type="range"
            min={1000}
            max={100000}
            step={1000}
            value={sliderValue}
            aria-label={t("visits")}
            onChange={(event) => updateVisits(event.currentTarget.value)}
          />
          <Options>
            {trafficPresets.map((preset) => (
              <OptionButton
                key={preset}
                type="button"
                data-variant="secondary"
                aria-pressed={visitsRaw === String(preset)}
                onClick={() => updateVisits(String(preset))}
              >
                {formatInt(preset, locale)}
              </OptionButton>
            ))}
          </Options>
        </TrafficControls>

        <Loss>
          <p>{t("visitVolume", { visits: formatInt(numericVisits, locale) })}</p>
          <strong id="loss-amount" aria-live="polite">
            {loss.count !== null && loss.unit ? (
              <Trans
                ns="report"
                i18nKey="lossAmount"
                values={{ unit: loss.unit }}
                components={{ number: <AnimatedLossCount count={loss.count} /> }}
              />
            ) : (
              loss.amount
            )}
          </strong>
          <p>{loss.detail}</p>
        </Loss>

        {proView ? (
          <ProPlan className="pro-print">
            <h3>{t("proPotential", { rate: proView.unlockedPotentialCr })}</h3>
            <ExtendedPlan plan={proView} locale={locale} forecast={viewModel.predictedDisplay} />
            {!proView.extended && proView.actionItems.map((item) => (
              <ProItem as="article" key={item.key} lang={viewModel.contentLocale}>
                <h4>{item.title}</h4>
                <p>{item.action}</p>
                {item.expectedLift && <strong>{item.expectedLift}</strong>}
              </ProItem>
            ))}
            {proView.antiPatterns.length > 0 && (
              <ProItem>
                <h4>{t("antiPatterns")}</h4>
                <ul>
                  {proView.antiPatterns.map((item) => (
                    <li key={item.key} lang={viewModel.contentLocale}>
                      {item.text}
                    </li>
                  ))}
                </ul>
              </ProItem>
            )}
            {proView.readyCopyFormulas.length > 0 && (
              <ProItem>
                <h4>{t("copyFormulas")}</h4>
                <ul>
                  {proView.readyCopyFormulas.map((item) => (
                    <li key={item.key} lang={viewModel.contentLocale}>
                      {item.text}
                    </li>
                  ))}
                </ul>
              </ProItem>
            )}
            <ProActions>
              {downloadUrl && (
                <>
                  <DownloadButton data-block href={downloadUrl} download>
                    {t("download")}
                  </DownloadButton>
                  <DownloadButton data-block data-variant="secondary" href={downloadUrl + "&format=html"} download>
                    {t("downloadHtml")}
                  </DownloadButton>
                </>
              )}
              <Button type="button" data-block data-variant="secondary" onClick={printProPlan}>
                {t("print")}
              </Button>
            </ProActions>
          </ProPlan>
        ) : (
          <ProPlan>
            <h3>{t("planTitle")}</h3>
            <FeatureList>
              {planFeatures.map((item) => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" /> {t(item)}
                </li>
              ))}
            </FeatureList>
            {pstOrder ? (
              <PaymentPanel>
                <Row>
                  <h3>{t("checkoutTitle")}</h3>
                  <Button type="button" data-variant="text" onClick={closeOrder}>
                    {t("close")}
                  </Button>
                </Row>
                {activeVariant ? (
                  <>
                    <Status>{t("chooseNetwork")}</Status>
                    <Options>
                      {pstOrder.variants.map((variant, index) => (
                        <OptionButton
                          key={variant.network + "-" + variant.token + "-" + index}
                          type="button"
                          data-variant="secondary"
                          aria-pressed={selectedVariantIdx === index}
                          onClick={() => setSelectedVariantIdx(index)}
                        >
                          {variant.token.toUpperCase()} ({variant.network})
                        </OptionButton>
                      ))}
                    </Options>
                    <TransferDetails>
                      <div>
                        <p>{t("transferAmount")}</p>
                        <Row>
                          <code>
                            {activeVariant.amount} {activeVariant.token.toUpperCase()}
                          </code>
                          <Button
                            type="button"
                            data-variant="text"
                            onClick={() => void handleCopy(activeVariant.amount, "amount")}
                          >
                            {copiedField === "amount" ? t("copied") : t("copy")}
                          </Button>
                        </Row>
                      </div>
                      <div>
                        <p>{t("deposit", { network: activeVariant.network })}</p>
                        <Row>
                          <code>{activeVariant.address}</code>
                          <Button
                            type="button"
                            data-variant="text"
                            onClick={() => void handleCopy(activeVariant.address, "address")}
                          >
                            {copiedField === "address" ? t("copied") : t("copy")}
                          </Button>
                        </Row>
                      </div>
                    </TransferDetails>
                  </>
                ) : (
                  <Status>
                    {t("noPaymentVariants", {
                      id: pstOrder.orderUuid,
                      amount: pstOrder.amount,
                      currency: pstOrder.currency,
                    })}
                  </Status>
                )}
                <Status>{t("paymentExpiry")}</Status>
                <Button type="button" data-block disabled={checkingPayment} onClick={checkPayment}>
                  {checkingPayment ? t("checkingPayment") : t("checkPayment")}
                </Button>
              </PaymentPanel>
            ) : downloadUrl ? (
              <>
                <DownloadButton data-block href={downloadUrl} download>
                  {t("getPlan")} <ArrowRight size={16} aria-hidden="true" />
                </DownloadButton>
                <DownloadButton data-block data-variant="secondary" href={downloadUrl + "&format=html"} download>
                  {t("downloadHtml")}
                </DownloadButton>
              </>
            ) : (
              <>
                <Button type="button" data-block disabled={paying} onClick={handleCheckout}>
                  <span>{paying ? t("creatingInvoice") : offerLabel}</span>
                  {!paying && <ArrowRight size={16} aria-hidden="true" />}
                </Button>
                <PayHint>{t("payback")}</PayHint>
              </>
            )}
            {gateMessage && <Status role="status">{gateMessage}</Status>}
          </ProPlan>
        )}
      </TrafficPanel>

      {!proView && !pstOrder && (
        <BottomBar aria-label={t("proAudit")}>
          <div>
            {t("proAudit")} <strong>{downloadUrl ? t("freeDownload") : "$19"}</strong>
          </div>
          {downloadUrl ? (
            <DownloadButton href={downloadUrl} download>{t("getPlan")}</DownloadButton>
          ) : (
            <Button type="button" disabled={paying} onClick={handleCheckout}>
              {paying ? t("opening") : t("getPlan")}
            </Button>
          )}
        </BottomBar>
      )}
    </ReportSection>
  );
}
