import { memo, type RefObject } from "react";
import { ArrowLeft, ArrowRight, Check, Gauge } from "lucide-react";
import type { PredictResponse, ProReport } from "@/lib/predict-types";
import { Badge, Button, Range, Status } from "@/ui";
import { useAuditPayment, useAuditReport, useCountUp } from "@features/audit/hooks";
import { formatInt } from "../../utils";
import {
  BottomBar,
  Category,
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

const trafficPresets = [5000, 10000, 25000, 50000, 100000] as const;
const payback = "Окупается с первого привлечённого клиента.";
const planFeatures = [
  "ТЗ для дизайнера и копирайтера: заголовок и схема первого экрана.",
  "Разбор ошибок, которые мешают масштабировать платный трафик.",
  "Чеклист улучшений для мобильной версии.",
] as const;

const AnimatedLossCount = memo(function AnimatedLossCount({ count }: { count: number }) {
  const animated = useCountUp(count);
  return <span>{formatInt(animated)}</span>;
});

type AuditReportProps = {
  report: PredictResponse;
  resultRef: RefObject<HTMLElement | null>;
  onReset: () => void;
  pro: ProReport | null;
  onUnlocked: (report: ProReport, auditId: string) => void;
};

export function AuditReport({ report, resultRef, onReset, pro, onUnlocked }: AuditReportProps) {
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
    handleDownloadProPlan,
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
          <ArrowLeft size={16} aria-hidden="true" /> Назад
        </Button>
        <Category>{viewModel.categoryLabel}</Category>
      </Toolbar>

      <Summary>
        {previewImage && <img src={previewImage} alt="" onError={hidePreviewImage} />}
        <SummaryBody>
          <h1 id="audit-host">{viewModel.host}</h1>
          <Metrics>
            <div>
              <dt>Оценка CR</dt>
              <dd data-band={viewModel.band}>{viewModel.predictedDisplay}</dd>
            </div>
            <div>
              <dt>Потенциал</dt>
              <dd>
                {viewModel.rangeLowDisplay}–{viewModel.rangeHighDisplay}
              </dd>
            </div>
            {viewModel.nicheMedianDisplay && (
              <div>
                <dt>Норма ниши</dt>
                <dd>{viewModel.nicheMedianDisplay}</dd>
              </div>
            )}
          </Metrics>
          <p>{viewModel.verdict}</p>
        </SummaryBody>
      </Summary>

      <Group aria-labelledby="diagnosis">
        <SectionTitle id="diagnosis">Экспресс-диагностика</SectionTitle>
        <ZoneList>
          {viewModel.zones.map(({ zone, view }) => (
            <Zone key={zone.id}>
              <Row>
                <h3>{zone.title}</h3>
                <Badge data-tone={view.tone}>{view.label}</Badge>
              </Row>
              <p>{view.diagnosis}</p>
            </Zone>
          ))}
        </ZoneList>
      </Group>

      <TrafficPanel as="section" aria-labelledby="traffic-title">
        <TrafficTitle>
          <TrafficIcon>
            <Gauge size={20} aria-hidden="true" />
          </TrafficIcon>
          <SectionTitle id="traffic-title">Сколько вы теряете на этом трафике</SectionTitle>
        </TrafficTitle>

        <TrafficControls>
          <label htmlFor="monthly-visits">Визитов в месяц</label>
          <VisitField
            id="monthly-visits"
            inputMode="numeric"
            autoComplete="off"
            aria-describedby="loss-amount"
            value={visitsRaw ? formatInt(numericVisits) : ""}
            onChange={(event) => updateVisits(event.currentTarget.value)}
          />
          <Range
            type="range"
            min={1000}
            max={100000}
            step={1000}
            value={sliderValue}
            aria-label="Визиты в месяц"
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
                {formatInt(preset)}
              </OptionButton>
            ))}
          </Options>
        </TrafficControls>

        <Loss>
          <p>При объёме {formatInt(numericVisits)} визитов</p>
          <strong id="loss-amount" aria-live="polite">
            {loss.count !== null && loss.unit ? (
              <>
                Теряете минимум: ~<AnimatedLossCount count={loss.count} /> {loss.unit} в месяц
              </>
            ) : (
              loss.amount
            )}
          </strong>
          <p>{loss.detail}</p>
        </Loss>

        {proView ? (
          <ProPlan className="pro-print">
            <h3>Потенциал до {proView.unlockedPotentialCr}</h3>
            {proView.actionItems.map((item) => (
              <ProItem as="article" key={item.key}>
                <h4>{item.title}</h4>
                <p>{item.action}</p>
                {item.expectedLift && <strong>{item.expectedLift}</strong>}
              </ProItem>
            ))}
            {proView.antiPatterns.length > 0 && (
              <ProItem>
                <h4>Анти-паттерны</h4>
                <ul>
                  {proView.antiPatterns.map((item) => (
                    <li key={item.key}>{item.text}</li>
                  ))}
                </ul>
              </ProItem>
            )}
            {proView.readyCopyFormulas.length > 0 && (
              <ProItem>
                <h4>Готовые формулировки</h4>
                <ul>
                  {proView.readyCopyFormulas.map((item) => (
                    <li key={item.key}>{item.text}</li>
                  ))}
                </ul>
              </ProItem>
            )}
            <ProActions>
              <Button type="button" data-block onClick={handleDownloadProPlan}>
                Скачать Pro-отчёт (файл)
              </Button>
              <Button type="button" data-block data-variant="secondary" onClick={printProPlan}>
                Распечатать / Сохранить в PDF
              </Button>
            </ProActions>
          </ProPlan>
        ) : (
          <ProPlan>
            <h3>Что входит в Pro-план</h3>
            <FeatureList>
              {planFeatures.map((item) => (
                <li key={item}>
                  <Check size={16} aria-hidden="true" /> {item}
                </li>
              ))}
            </FeatureList>
            {pstOrder ? (
              <PaymentPanel>
                <Row>
                  <h3>Оплата Pro-аудита через PST.NET</h3>
                  <Button type="button" data-variant="text" onClick={closeOrder}>
                    Закрыть
                  </Button>
                </Row>
                {activeVariant ? (
                  <>
                    <Status>Выберите сеть и токен для перевода.</Status>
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
                        <p>Точная сумма к отправке</p>
                        <Row>
                          <code>
                            {activeVariant.amount} {activeVariant.token.toUpperCase()}
                          </code>
                          <Button
                            type="button"
                            data-variant="text"
                            onClick={() => void handleCopy(activeVariant.amount, "amount")}
                          >
                            {copiedField === "amount" ? "Скопировано" : "Копировать"}
                          </Button>
                        </Row>
                      </div>
                      <div>
                        <p>Адрес депозита ({activeVariant.network})</p>
                        <Row>
                          <code>{activeVariant.address}</code>
                          <Button
                            type="button"
                            data-variant="text"
                            onClick={() => void handleCopy(activeVariant.address, "address")}
                          >
                            {copiedField === "address" ? "Скопировано" : "Копировать"}
                          </Button>
                        </Row>
                      </div>
                    </TransferDetails>
                  </>
                ) : (
                  <Status>
                    Счёт {pstOrder.orderUuid} создан ({pstOrder.amount} {pstOrder.currency}).
                    PST.NET не вернул доступные варианты оплаты.
                  </Status>
                )}
                <Status>
                  Счёт действует 30 минут. Pro-отчёт откроется после подтверждения перевода.
                </Status>
                <Button type="button" data-block disabled={checkingPayment} onClick={checkPayment}>
                  {checkingPayment ? "Проверяем оплату…" : "Я оплатил — проверить статус"}
                </Button>
              </PaymentPanel>
            ) : (
              <>
                <Button type="button" data-block disabled={paying} onClick={handleCheckout}>
                  <span>{paying ? "Создаём счёт…" : offerLabel}</span>
                  {!paying && <ArrowRight size={16} aria-hidden="true" />}
                </Button>
                <PayHint>{payback}</PayHint>
              </>
            )}
            {gateMessage && <Status role="status">{gateMessage}</Status>}
          </ProPlan>
        )}
      </TrafficPanel>

      {!proView && !pstOrder && (
        <BottomBar aria-label="Pro-аудит">
          <div>
            Pro-аудит <strong>$19</strong>
          </div>
          <Button type="button" disabled={paying} onClick={handleCheckout}>
            {paying ? "Открываем…" : "Забрать план"}
          </Button>
        </BottomBar>
      )}
    </ReportSection>
  );
}
