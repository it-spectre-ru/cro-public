import {
  AlertCircle,
  ArrowRight,
  Briefcase,
  GraduationCap,
  Link2,
  ScanLine,
  ShoppingBag,
  Smartphone,
} from "lucide-react";
import { Status } from "@/ui";
import { useAuditScreen } from "@features/audit/hooks";
import { AuditReport } from "../AuditReport";
import {
  Brand,
  BrandMark,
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
  ScanGraphic,
  ScreenFooter,
  Submit,
  UrlField,
} from "./styles";

const examples = [
  {
    label: "Интернет-магазин",
    hint: "Корзина ~2,3%",
    url: "https://www.allbirds.com",
    tone: "blue",
    Icon: ShoppingBag,
  },
  {
    label: "B2B SaaS",
    hint: "Триал ~4,1%",
    url: "https://linear.app",
    tone: "high",
    Icon: Briefcase,
  },
  {
    label: "Мобильные сервисы",
    hint: "Заявки ~3,5%",
    url: "https://www.calm.com",
    tone: "violet",
    Icon: Smartphone,
  },
  {
    label: "Онлайн-курсы",
    hint: "Заявки ~2,8%",
    url: "https://www.duolingo.com",
    tone: "mid",
    Icon: GraduationCap,
  },
] as const;

export function AuditScreen() {
  const {
    url,
    changeUrl,
    phase,
    report,
    pro,
    confirming,
    payNote,
    analysis,
    serverError,
    clientError,
    inputRef,
    resultRef,
    onSubmit,
    reset,
    unlockReport,
  } = useAuditScreen();

  return (
    <Page data-floating={phase === "done" && !pro}>
      <Brand>
        <BrandMark>
          <ScanLine size={22} aria-hidden="true" />
        </BrandMark>
        <span>AI-аудит</span>
      </Brand>

      {phase === "done" && report?.public_report ? (
        <AuditReport
          report={report}
          resultRef={resultRef}
          pro={pro}
          onReset={reset}
          onUnlocked={unlockReport}
        />
      ) : (
        <>
          <Intro aria-labelledby="audit-title">
            <ScanGraphic aria-hidden="true" />
            <Headline id="audit-title">Где сайт теряет заявки?</Headline>
            <Lead>Проверьте первый экран и сравните потенциал конверсии с нормой вашей ниши.</Lead>
          </Intro>

          {payNote && <Message role="status">{payNote}</Message>}

          <Form onSubmit={onSubmit} noValidate>
            {confirming ? (
              <Message role="status">Подтверждаем оплату…</Message>
            ) : phase === "loading" ? (
              <Progress>
                <ProgressHeading>
                  <span role="status">{analysis.label}</span>
                  <strong aria-hidden="true">{analysis.display}%</strong>
                </ProgressHeading>
                <ProgressTrack
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={analysis.display}
                  aria-label="Ход анализа"
                >
                  <span style={{ width: analysis.percent + "%" }} />
                </ProgressTrack>
                <Status>Обычно занимает 8–12 секунд</Status>
              </Progress>
            ) : (
              <>
                <FormFields>
                  <FieldLabel htmlFor="page-url">Адрес страницы</FieldLabel>
                  <InputWrap>
                    <Link2 size={18} aria-hidden="true" />
                    <UrlField
                      ref={inputRef}
                      id="page-url"
                      name="url"
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      spellCheck={false}
                      placeholder="https://yoursite.ru"
                      value={url}
                      aria-invalid={Boolean(clientError)}
                      aria-describedby={clientError ? "url-error" : undefined}
                      onChange={(event) => changeUrl(event.currentTarget.value)}
                    />
                  </InputWrap>
                  {clientError && (
                    <Status role="alert" id="url-error">
                      {clientError}
                    </Status>
                  )}
                  <Submit type="submit">
                    Рассчитать конверсию бесплатно <ArrowRight size={17} aria-hidden="true" />
                  </Submit>
                </FormFields>

                <Examples aria-labelledby="examples-title">
                  <h2 id="examples-title">Попробуйте на примере</h2>
                  <ExampleGrid>
                    {examples.map(({ label, hint, url: exampleUrl, tone, Icon }) => (
                      <ExampleButton
                        key={exampleUrl}
                        type="button"
                        onClick={() => changeUrl(exampleUrl)}
                      >
                        <ExampleIcon data-tone={tone}>
                          <Icon size={16} aria-hidden="true" />
                        </ExampleIcon>
                        <span>
                          <strong>{label}</strong>
                          <small>{hint}</small>
                        </span>
                      </ExampleButton>
                    ))}
                  </ExampleGrid>
                </Examples>
              </>
            )}
          </Form>

          {serverError && (
            <Message role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <div>
                <strong>Прогноз не собран</strong>
                <p>{serverError.message}</p>
              </div>
            </Message>
          )}

          <ScreenFooter>
            Оценка опирается на исследование 600+ воронок Digital Applied. Для проверки карта не
            нужна.
          </ScreenFooter>
        </>
      )}
    </Page>
  );
}
