import { Accordion, AccordionItem, Progress } from "@/ui/reui";
import { ExtendedPlan } from "../ExtendedPlan";
import { SaveReport } from "../SaveReport";
import { useTranslation } from "react-i18next";
import { type RefObject } from "react";
import { ArrowLeft, ArrowRight, Check, Gauge } from "lucide-react";
import type { PredictResponse, ProReport, ReportDeliveryOptions } from "@/lib/predict-types";
import { Badge, Button, Status } from "@/ui";
import { useAuditPayment, useAuditReport, useCountUp } from "@features/audit/hooks";
import { planFeatures } from "./constants";
import {
  BottomBar,
  Category,
  DownloadButton,
  FeatureList,
  Group,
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
  TrafficIcon,
  TrafficPanel,
  TrafficTitle,
  TransferDetails,
  Diagnosis,
  ZoneList,
} from "./styles";

type AuditReportProps = {
  report: PredictResponse;
  delivery: ReportDeliveryOptions;
  resultRef: RefObject<HTMLElement | null>;
  onReset: () => void;
  pro: ProReport | null;
  onUnlocked: (report: ProReport, auditId: string, downloadUrl: string) => void;
};

function Readiness({ score }: { score: number }) {
  const count = useCountUp(score);
  const { t } = useTranslation("report");
  return (
    <>
      <dd aria-label={score + " / 100"}>
        <span aria-hidden>{count}</span> <small aria-hidden>/ 100</small>
      </dd>
      <Progress value={score} aria-label={t("readiness")} />
    </>
  );
}

export function AuditReport({
  report,
  delivery,
  resultRef,
  onReset,
  pro,
  onUnlocked,
}: AuditReportProps) {
  const { t } = useTranslation("report");
  const {
    viewModel,
    proView,
    previewImage,
    hidePreviewImage,
    offerLabel,
    locale,
    pdf,
    downloadUrl,
    printProPlan,
  } = useAuditReport(report, pro);
  const {
    checkoutRef,
    checkoutErrorRef,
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
        <Button type="button" variant="ghost" onClick={onReset}>
          <ArrowLeft size={16} aria-hidden="true" /> {t("back")}
        </Button>
        <Category lang={viewModel.contentLocale}>{viewModel.categoryLabel}</Category>
        {report.report_id && !proView && !pstOrder && (
          <BottomBar aria-label={t("proAudit")}>
            <div>
              {pdf.error ? (
                <span role="alert">{pdf.error}</span>
              ) : (
                <>
                  {t("proAudit")} <strong>{downloadUrl ? t("freeDownload") : "$19"}</strong>
                  {!downloadUrl && <small>{t("crypto")}</small>}
                </>
              )}
            </div>
            {downloadUrl ? (
              <DownloadButton
                href={downloadUrl}
                download
                onClick={pdf.downloadPdf}
                aria-busy={pdf.pending}
              >
                {pdf.pending ? t("downloading") : t("getPlan")}
              </DownloadButton>
            ) : (
              <Button type="button" disabled={paying} onClick={handleCheckout}>
                {paying ? t("opening") : t("checkoutAction")}
              </Button>
            )}
          </BottomBar>
        )}
      </Toolbar>

      <h1 id="audit-host">{viewModel.host}</h1>
      <Summary>
        <Metrics>
          <dt>{t("readiness")}</dt>
          {report.public_report?.readiness_score == null ? (
            <dd>—</dd>
          ) : (
            <Readiness score={report.public_report.readiness_score} />
          )}
        </Metrics>
        <SummaryBody>
          <h2>{t("mainFinding")}</h2>
          <p lang={viewModel.contentLocale}>{viewModel.verdict}</p>
        </SummaryBody>
      </Summary>
      <Status>{t("readinessHint")}</Status>

      <Group aria-labelledby="diagnosis">
        {locale !== viewModel.contentLocale && <Status>{t("originalLanguage")}</Status>}
        <SectionTitle id="diagnosis">{t("diagnosis")}</SectionTitle>
        {report.public_report?.capture_status && (
          <Status>{t(`captureStatus.${report.public_report.capture_status}`)}</Status>
        )}
        <Diagnosis data-preview={Boolean(previewImage)}>
          {previewImage && (
            <img src={previewImage} alt={viewModel.host} onError={hidePreviewImage} />
          )}
          <ZoneList>
            <Accordion
              type="multiple"
              defaultValue={viewModel.zones
                .filter((zone) => zone.view.tone !== "high")
                .map((zone) => zone.id)}
            >
              {viewModel.zones.map(({ id, title, view }) => (
                <AccordionItem
                  key={id}
                  value={id}
                  heading={
                    <>
                      <span>{title}</span>
                      <Badge data-tone={view.tone} lang={viewModel.contentLocale}>
                        {view.label}
                      </Badge>
                    </>
                  }
                >
                  <p lang={viewModel.contentLocale}>{view.diagnosis}</p>
                </AccordionItem>
              ))}
            </Accordion>
          </ZoneList>
        </Diagnosis>
      </Group>

      {report.report_id && !pro && (
        <SaveReport
          key={report.report_id}
          auditId={report.report_id}
          locale={locale}
          options={delivery}
        />
      )}

      {!report.report_id && !proView ? (
        <Status role="status">{t("assessmentOnly")}</Status>
      ) : (
        <TrafficPanel as="section" aria-labelledby="traffic-title">
          <TrafficTitle>
            <TrafficIcon>
              <Gauge size={20} aria-hidden="true" />
            </TrafficIcon>
            <SectionTitle id="traffic-title">{t("validationPlan")}</SectionTitle>
          </TrafficTitle>

          {proView ? (
            <ProPlan className="pro-print">
              <h3>{t("planTitle")}</h3>
              <ExtendedPlan plan={proView} locale={locale} />
              {!proView.extended &&
                proView.actionItems.map((item) => (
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
                    <DownloadButton
                      data-block
                      href={downloadUrl}
                      download
                      onClick={pdf.downloadPdf}
                      aria-busy={pdf.pending}
                    >
                      {pdf.pending ? t("downloading") : t("download")}
                    </DownloadButton>
                    <DownloadButton
                      data-block
                      variant="secondary"
                      href={downloadUrl + "&format=html"}
                      download
                    >
                      {t("downloadHtml")}
                    </DownloadButton>
                  </>
                )}
                {pdf.error && <Status role="alert">{pdf.error}</Status>}
                <Button type="button" data-block variant="secondary" onClick={printProPlan}>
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
                <PaymentPanel
                  ref={checkoutRef}
                  tabIndex={-1}
                  role="region"
                  aria-label={t("checkoutTitle")}
                >
                  <Row>
                    <h3>{t("checkoutTitle")}</h3>
                    <Button type="button" variant="ghost" onClick={closeOrder}>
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
                            variant="secondary"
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
                              variant="ghost"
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
                              variant="ghost"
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
                  <Button
                    type="button"
                    data-block
                    disabled={checkingPayment}
                    onClick={checkPayment}
                  >
                    {checkingPayment ? t("checkingPayment") : t("checkPayment")}
                  </Button>
                </PaymentPanel>
              ) : downloadUrl ? (
                <>
                  <DownloadButton
                    data-block
                    href={downloadUrl}
                    download
                    onClick={pdf.downloadPdf}
                    aria-busy={pdf.pending}
                  >
                    {pdf.pending ? t("downloading") : t("getPlan")}{" "}
                    <ArrowRight size={16} aria-hidden="true" />
                  </DownloadButton>
                  <DownloadButton
                    data-block
                    variant="secondary"
                    href={downloadUrl + "&format=html"}
                    download
                  >
                    {t("downloadHtml")}
                  </DownloadButton>
                </>
              ) : (
                <>
                  <Status>{t("paymentMethod")}</Status>
                  <Button type="button" data-block disabled={paying} onClick={handleCheckout}>
                    <span>{paying ? t("creatingInvoice") : offerLabel}</span>
                    {!paying && <ArrowRight size={16} aria-hidden="true" />}
                  </Button>
                  <PayHint>{t("payback")}</PayHint>
                </>
              )}
              {gateMessage && (
                <div ref={checkoutErrorRef} tabIndex={-1}>
                  <Status role="status">{gateMessage}</Status>
                </div>
              )}
            </ProPlan>
          )}
        </TrafficPanel>
      )}
    </ReportSection>
  );
}
