import { o as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
import { a as ShoppingBag, c as GraduationCap, d as Briefcase, f as ArrowRight, i as Smartphone, l as CircleAlert, o as Lock, p as ArrowLeft, r as Sparkles, s as Link2, t as WandSparkles, u as Check } from "../_libs/lucide-react.mjs";
import { t as clsx } from "../_libs/clsx.mjs";
import { t as twMerge } from "../_libs/tailwind-merge.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-DTFX-SFX.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function cn(...inputs) {
	return twMerge(clsx(inputs));
}
var APP_RELEASE = `бета 0.0.2`;
var BAND_CLASS = {
	low: "bg-low-bg text-low",
	medium: "bg-mid-bg text-mid",
	high: "bg-high-bg text-high"
};
var BADGE_NAME = {
	low: "badge--danger",
	mid: "badge--warning",
	high: "badge--success",
	muted: "badge--neutral"
};
var TRAFFIC_PRESETS = [
	5e3,
	1e4,
	25e3,
	5e4,
	1e5
];
var EXAMPLES = [
	{
		label: "Интернет-магазин",
		hint: "норма корзины ~2,3%",
		url: "https://www.allbirds.com",
		chip: "bg-chip-sky",
		Icon: ShoppingBag
	},
	{
		label: "B2B SaaS",
		hint: "норма в триал ~4,1%",
		url: "https://linear.app",
		chip: "bg-chip-mint",
		Icon: Briefcase
	},
	{
		label: "Мобильные сервисы",
		hint: "норма в лид ~3,5%",
		url: "https://www.calm.com",
		chip: "bg-chip-lilac",
		Icon: Smartphone
	},
	{
		label: "Онлайн-курсы / EdTech",
		hint: "норма заявки ~2,8%",
		url: "https://www.duolingo.com",
		chip: "bg-chip-sand",
		Icon: GraduationCap
	}
];
function validateUrl(value) {
	const trimmed = value.trim();
	if (!trimmed) return "Вставьте адрес страницы.";
	let url;
	try {
		url = new URL(trimmed);
	} catch {
		return "Это не похоже на адрес. Нужен полный URL с https://";
	}
	if (url.protocol !== "https:") return "Нужен защищённый адрес: https://";
	const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
	if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "127.0.0.1" || host.startsWith("10.") || host.startsWith("192.168.") || host.startsWith("172.16.") || host === "0.0.0.0") return "Внутренние адреса проверять нельзя.";
	if (!host.includes(".") && host !== "localhost") return "Укажите домен, например https://example.com";
	return null;
}
function safeCheckoutUrl(value) {
	try {
		const url = new URL(value);
		if (url.protocol === "https:") return true;
		return url.protocol === "http:" && (url.hostname === "127.0.0.1" || url.hostname === "localhost");
	} catch {
		return false;
	}
}
function readerText(value) {
	const jargon = /\b(TTFB|LCP|HTML|CSS|DOM|CLS|INP|FCP)\b|\d+\s*мс/i;
	return value.split(/(?<=[.!?])\s+/).filter((sentence) => !jargon.test(sentence)).join(" ").replace(/\babove the fold\b/gi, "на первом экране").replace(/\bbelow the fold\b/gi, "ниже первого экрана").replace(/\bCTA\b/g, "призыв").replace(/\bsticky(?:-bottom|-cta)?\b/gi, "кнопка при прокрутке").replace(/\baggregate[-\s]?stat\b/gi, "сводная цифра").replace(/\blead-gen\s*\/\s*quote\b/gi, "сбор заявок").replace(/\blead-gen\b/gi, "сбор заявок").replace(/\s*\/\s*quote\b/gi, "").replace(/\bB2B agency\s*\/\s*services\b/gi, "B2B-услуги").replace(/\bStub\b/g, "заглушка").replace(/recжет/gi, "режет").replace(/медианн\w*\s+перенос\w*/gi, "сравнение с рынком").replace(/около медианы/gi, "на уровне рынка").replace(/сидит около/gi, "держится на уровне").replace(/[—–]/g, ", ").replace(/\(\s*\)/g, "").replace(/\s{2,}/g, " ").replace(/\s+([,.;])/g, "$1").trim();
}
function displayPercent(value) {
	return value.replace(/(\d)\.(\d)/g, "$1,$2");
}
function techUnmeasured(label, diagnosis) {
	return /не сним|не измерен|не наблюд|штраф не став|замер не провод/i.test(`${label} ${diagnosis}`);
}
function presentedZone(zone) {
	if (zone.id === "tech" && techUnmeasured(zone.label, zone.diagnosis)) return {
		label: "Не измерено",
		tone: "muted",
		diagnosis: "Замер скорости не проводился. Есть риск, что часть людей уходит с телефона, не дождавшись открытия страницы."
	};
	const label = readerText(zone.label);
	return {
		label,
		tone: zoneTone(zone.status, label),
		diagnosis: readerText(zone.diagnosis)
	};
}
function zoneTone(status, label) {
	const text = label.toLowerCase();
	if (/не измерен|не наблюд|нейтрал/.test(text)) return "muted";
	if (status === "bad" || /слаб|критич/.test(text)) return "low";
	if (status === "risk" || /риск|вниман/.test(text)) return "mid";
	if (status === "good" || /норме|отлич|выше/.test(text)) return "high";
	if (status === "neutral") return "muted";
	return "muted";
}
function parseRate(value) {
	const match = value.replace(/\s/g, "").replace(",", ".").match(/(\d+(?:\.\d+)?)/);
	if (!match?.[1]) return null;
	const number = Number(match[1]);
	return Number.isFinite(number) ? number : null;
}
function parseVisits(raw) {
	if (!/^\d+$/.test(raw)) return null;
	const number = Number(raw);
	if (!Number.isFinite(number) || number < 1e3 || number > 5e7) return null;
	return number;
}
function formatInt(value) {
	return new Intl.NumberFormat("ru-RU").format(value);
}
function ruCount(value, forms) {
	const abs = Math.abs(value) % 100;
	const last = abs % 10;
	if (abs > 10 && abs < 20) return forms[2];
	if (last === 1) return forms[0];
	if (last >= 2 && last <= 4) return forms[1];
	return forms[2];
}
function actionForms(category) {
	const text = category.toLowerCase();
	if (/корзин|товар|магазин|витрин|ecom|dtc|покуп/.test(text)) return {
		unit: [
			"добавление в корзину",
			"добавления в корзину",
			"добавлений в корзину"
		],
		back: "заказов"
	};
	if (/\bsaas\b|триал|подписк/.test(text)) return {
		unit: [
			"триал",
			"триала",
			"триалов"
		],
		back: "триалов"
	};
	if (/регистрац/.test(text)) return {
		unit: [
			"регистрация",
			"регистрации",
			"регистраций"
		],
		back: "регистраций"
	};
	if (/заявк|лид|квот|услуг|сервис|контакт/.test(text)) return {
		unit: [
			"заявка",
			"заявки",
			"заявок"
		],
		back: "заявок"
	};
	return {
		unit: [
			"целевое действие",
			"целевых действия",
			"целевых действий"
		],
		back: "действий"
	};
}
function zoneBlame(titles) {
	const names = titles.map((title) => title.toLowerCase()).slice(0, 2);
	if (names.length === 0) return "слабых мест первого экрана";
	if (names.length === 1) return `зоны «${names[0]}»`;
	return `двух зон: ${names[0]} и ${names[1]}`;
}
function marketStance(predicted, median) {
	if (predicted === null || median === null) return "уже можно сравнить с рынком";
	const delta = predicted - median;
	if (delta <= -.4) return "отстаёт от нормы ниши";
	if (delta >= .4) return "уже выше нормы ниши";
	return "держится на уровне рынка";
}
function pointsLabel(value) {
	return value.toFixed(1).replace(".", ",");
}
function verdictText(input) {
	const predicted = parseRate(input.predictedLabel);
	const high = parseRate(input.highLabel);
	const stance = marketStance(predicted, input.medianLabel === "—" ? null : parseRate(input.medianLabel));
	const gap = predicted !== null && high !== null ? high - predicted : 0;
	if (gap > .049) return `Ваш лендинг ${stance}. Но вы недополучаете до +${pointsLabel(gap)}% к конверсии из-за ${zoneBlame(input.weakTitles)}.`;
	return `Ваш лендинг ${stance}. Заметного разрыва до верхней границы прогноза нет: страница уже близка к своему потолку на этом экране.`;
}
function hostOf(value) {
	try {
		return new URL(value).hostname.replace(/^www\./, "");
	} catch {
		return value;
	}
}
var STATUS_STEPS = [
	{
		at: 0,
		text: "Сканирование структуры первого экрана..."
	},
	{
		at: 3,
		text: "Сопоставление элементов с 600+ воронками ниши..."
	},
	{
		at: 6,
		text: "Расчет математической модели конверсии..."
	},
	{
		at: 9,
		text: "Финализируем персональный расчет... Почти готово"
	}
];
function useAnalysisProgress(active) {
	const [percent, setPercent] = (0, import_react.useState)(0);
	const [label, setLabel] = (0, import_react.useState)(STATUS_STEPS[0].text);
	const timerRef = (0, import_react.useRef)(null);
	const stoppedRef = (0, import_react.useRef)(false);
	const finishingRef = (0, import_react.useRef)(false);
	function clearTimer() {
		if (timerRef.current !== null) {
			window.clearInterval(timerRef.current);
			timerRef.current = null;
		}
	}
	(0, import_react.useEffect)(() => {
		if (!active) {
			clearTimer();
			stoppedRef.current = false;
			finishingRef.current = false;
			setPercent(0);
			setLabel(STATUS_STEPS[0].text);
			return;
		}
		if (finishingRef.current) return;
		stoppedRef.current = false;
		const started = Date.now();
		let current = 0;
		timerRef.current = window.setInterval(() => {
			if (stoppedRef.current || finishingRef.current) return;
			if (current < 70) current += 1.2;
			else if (current < 90) current += .5;
			else current += (99 - current) * .04;
			setPercent(Math.min(current, 98.9));
			const elapsed = (Date.now() - started) / 1e3;
			let next = STATUS_STEPS[0].text;
			for (let index = STATUS_STEPS.length - 1; index >= 0; index -= 1) {
				const step = STATUS_STEPS[index];
				if (step && elapsed >= step.at) {
					next = step.text;
					break;
				}
			}
			setLabel((previous) => previous === next ? previous : next);
		}, 100);
		return () => {
			stoppedRef.current = true;
			clearTimer();
		};
	}, [active]);
	function finish() {
		finishingRef.current = true;
		stoppedRef.current = true;
		clearTimer();
		setPercent(100);
		setLabel("Готово!");
		return new Promise((resolve) => {
			window.setTimeout(resolve, 350);
		});
	}
	return {
		percent,
		label,
		display: Math.floor(percent),
		finish
	};
}
function useCountUp(target) {
	const [shown, setShown] = (0, import_react.useState)(target ?? 0);
	const shownRef = (0, import_react.useRef)(shown);
	shownRef.current = shown;
	(0, import_react.useEffect)(() => {
		if (target === null) return;
		const from = shownRef.current;
		if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || from === target) {
			setShown(target);
			return;
		}
		const start = performance.now();
		let frame = 0;
		const tick = (now) => {
			const progress = Math.min(1, (now - start) / 380);
			const eased = 1 - (1 - progress) ** 3;
			setShown(Math.round(from + (target - from) * eased));
			if (progress < 1) frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [target]);
	return shown;
}
function lossView(input) {
	const blank = (amount, detail) => ({
		amount,
		detail,
		count: null,
		unit: null
	});
	const visits = parseVisits(input.visitsRaw);
	if (visits === null) return blank("Укажите хотя бы 1 000 визитов в месяц.", "Тогда посчитаем, сколько целевых действий теряется между текущим прогнозом и верхней границей.");
	const predicted = parseRate(input.predictedLabel);
	const high = parseRate(input.highLabel);
	const median = input.medianLabel === "—" ? null : parseRate(input.medianLabel);
	const target = high !== null && predicted !== null && high > predicted ? high : median;
	const targetLabel = high !== null && predicted !== null && high > predicted ? input.highLabel : input.medianLabel;
	const { unit, back } = actionForms(input.category);
	if (predicted === null || target === null || targetLabel === "—") return blank("Верхнюю границу для этой страницы посчитать не из чего.", "Сначала нужен прогноз и норма ниши.");
	const gap = target - predicted;
	const count = Math.round(Math.abs(gap) / 100 * visits);
	const own = displayPercent(input.predictedLabel);
	const bench = displayPercent(targetLabel);
	const money = `Разрыв между текущими ${own} и потенциальными ${bench} — это прямая потеря целевых ${back}, за которые вы уже платите рекламой или поиском.`;
	if (gap > .049 && count >= 1) {
		const unitLabel = ruCount(count, unit);
		return {
			amount: `Теряете минимум: ~${formatInt(count)} ${unitLabel} в месяц`,
			detail: money,
			count,
			unit: unitLabel
		};
	}
	if (gap > .049) return blank("До верхней границы меньше одного действия в месяц.", money);
	return blank("На этом трафике дополнительного разрыва нет.", `Прогноз ${own} уже на уровне ${bench}. Страница не сливает заметный объём ${back} относительно своего потолка.`);
}
async function readPrediction(response, onStep) {
	if (!(response.headers.get("content-type") ?? "").includes("application/x-ndjson") || !response.body) return await response.json();
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let result = null;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split("\n");
		buffer = lines.pop() ?? "";
		for (const line of lines) {
			if (!line.trim()) continue;
			const event = JSON.parse(line);
			if (event.type === "step" && event.step) onStep(event.step);
			if (event.type === "result" && event.payload) result = event.payload;
		}
	}
	if (!result) throw new Error("empty");
	return result;
}
function AuditApp() {
	const [url, setUrl] = (0, import_react.useState)("");
	const [clientError, setClientError] = (0, import_react.useState)(null);
	const [phase, setPhase] = (0, import_react.useState)("idle");
	const [report, setReport] = (0, import_react.useState)(null);
	const [pro, setPro] = (0, import_react.useState)(null);
	const [confirming, setConfirming] = (0, import_react.useState)(false);
	const [payNote, setPayNote] = (0, import_react.useState)(null);
	const analysis = useAnalysisProgress(phase === "loading");
	const inputRef = (0, import_react.useRef)(null);
	const resultRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const params = new URLSearchParams(window.location.search);
		const payment = params.get("payment");
		const auditId = params.get("audit_id");
		if (!auditId) return;
		if (payment === "cancel") {
			setPayNote("Оплата отменена. Закрытая часть отчёта не открывалась.");
			return;
		}
		if (payment !== "success") return;
		let stopped = false;
		setConfirming(true);
		setPayNote(null);
		async function poll() {
			for (let attempt = 0; attempt < 5; attempt += 1) {
				if (attempt > 0) await new Promise((resolve) => window.setTimeout(resolve, 2e3));
				if (stopped) return;
				try {
					const response = await fetch(`/api/v1/audits/${encodeURIComponent(auditId)}`, { cache: "no-store" });
					if (!response.ok) continue;
					const audit = await response.json();
					if (!audit.is_paid || !audit.free_report || !audit.pro_report) continue;
					if (stopped) return;
					setReport({
						input_url: audit.target_url,
						report_id: audit.audit_id,
						public_report: audit.free_report,
						error: null
					});
					setPro(audit.pro_report);
					setPhase("done");
					setConfirming(false);
					return;
				} catch {}
			}
			if (!stopped) {
				setConfirming(false);
				setPayNote("Оплата ещё не подтверждена. Если деньги списались, обновите страницу через минуту.");
			}
		}
		poll();
		return () => {
			stopped = true;
		};
	}, []);
	async function onSubmit(event) {
		event.preventDefault();
		const problem = validateUrl(url);
		setClientError(problem);
		if (problem) return;
		setPhase("loading");
		setReport(null);
		setPro(null);
		try {
			const payload = await readPrediction(await fetch("/api/v1/predict", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					accept: "application/x-ndjson"
				},
				body: JSON.stringify({ url: url.trim() })
			}), () => {});
			if (payload.public_report) {
				await analysis.finish();
				setReport(payload);
				setPhase("done");
				window.setTimeout(() => resultRef.current?.focus(), 50);
			} else {
				setReport(payload);
				setPhase("idle");
			}
		} catch {
			setReport({
				input_url: url.trim(),
				report_id: null,
				public_report: null,
				error: {
					code: "NETWORK",
					message: "Не удалось связаться с сервисом прогноза. Попробуйте ещё раз."
				}
			});
			setPhase("idle");
		}
	}
	function reset() {
		setPhase("idle");
		setReport(null);
		setPro(null);
		setClientError(null);
		window.setTimeout(() => inputRef.current?.focus(), 30);
	}
	const serverError = report?.error && !report.public_report ? report.error : null;
	const reportBody = report?.public_report ?? null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: cn("page-container mx-auto w-full max-w-md px-4 pt-6", phase === "done" && !pro ? "has-floating-bar" : "pb-10"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex items-center justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "grid size-11 place-items-center rounded-full bg-accent text-accent-fg shadow-card",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkles, {
							className: "size-5",
							"aria-hidden": "true"
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block text-sm font-bold leading-none text-fg",
						children: "AI-аудит"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "mt-1 block text-xs text-muted tabular-nums",
						children: APP_RELEASE
					})] })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-full bg-surface px-3 py-2 text-xs font-semibold text-muted shadow-card",
					children: "Первый экран"
				})]
			}),
			payNote && phase !== "done" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-sm leading-relaxed text-muted",
				role: "status",
				children: payNote
			}) : null,
			phase !== "done" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "text-3xl font-extrabold leading-tight tracking-tight text-fg",
						children: "Узнайте реальный потенциал конверсии вашего сайта"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-3 text-sm leading-relaxed text-muted",
						children: "Проверьте лендинг за 10 секунд: алгоритм сопоставит структуру первого экрана с бенчмарками вашей ниши и покажет, где вы теряете заявки."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("form", {
						onSubmit,
						noValidate: true,
						className: "mt-6",
						children: confirming ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm leading-relaxed text-muted",
							role: "status",
							children: "Подтверждаем оплату…"
						}) : phase === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "progress-card",
							role: "status",
							"aria-live": "polite",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
									className: "progress-header",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "progress-status-wrap",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "progress-spinner-dot",
											"aria-hidden": "true"
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: cn("progress-status-text step-in", analysis.percent >= 90 && analysis.percent < 100 && "is-waiting"),
											children: analysis.label
										}, analysis.label)]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "progress-value",
										children: [analysis.display, "%"]
									})]
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
									className: "progress-track",
									role: "progressbar",
									"aria-valuemin": 0,
									"aria-valuemax": 100,
									"aria-valuenow": analysis.display,
									"aria-label": analysis.label,
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
										className: "progress-bar-fill",
										style: { width: `${analysis.percent}%` },
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "progress-shimmer",
											"aria-hidden": "true"
										})
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "progress-hint",
									children: "Обычно занимает 8–12 секунд"
								})
							]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "page-url",
								className: "sr-only",
								children: "Адрес страницы"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "relative",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link2, {
										className: "pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-subtle",
										"aria-hidden": "true"
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
										ref: inputRef,
										id: "page-url",
										name: "url",
										type: "url",
										inputMode: "url",
										autoComplete: "off",
										spellCheck: false,
										placeholder: "https://yoursite.ru",
										value: url,
										"aria-invalid": Boolean(clientError),
										"aria-describedby": clientError ? "url-error" : void 0,
										onChange: (event) => {
											setUrl(event.target.value);
											if (clientError) setClientError(null);
										},
										className: cn("h-16 w-full rounded-md bg-surface pr-14 pl-12 text-base text-fg shadow-card", "placeholder:text-subtle placeholder:italic disabled:opacity-60")
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
										type: "submit",
										"aria-label": "Рассчитать конверсию бесплатно",
										className: "press absolute top-1/2 right-2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-accent disabled:opacity-40",
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WandSparkles, {
											className: "size-5",
											"aria-hidden": "true"
										})
									})
								]
							}),
							clientError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								id: "url-error",
								className: "mt-3 text-sm text-low",
								role: "alert",
								children: clientError
							}) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-6 text-sm font-medium text-muted",
								children: "Или посмотрите пример разбора для вашей ниши"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-3 grid grid-cols-2 gap-3",
								children: EXAMPLES.map((example) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
									type: "button",
									onClick: () => {
										setUrl(example.url);
										setClientError(null);
									},
									className: cn("press flex min-h-16 items-center gap-3 rounded-md px-3 text-left", example.chip),
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(example.Icon, {
										className: "size-5 shrink-0 text-fg",
										"aria-hidden": "true"
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
										className: "min-w-0",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-sm font-semibold text-fg",
											children: example.label
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "block text-xs text-muted",
											children: example.hint
										})]
									})]
								}, example.url))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
								type: "submit",
								className: "press mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-accent text-base font-semibold text-accent-fg",
								children: ["Рассчитать конверсию бесплатно", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
									className: "size-4",
									"aria-hidden": "true"
								})]
							})
						] })
					}),
					serverError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						role: "alert",
						className: "mt-4 flex gap-3 rounded-lg bg-low-bg p-4 text-low shadow-card",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleAlert, {
							className: "mt-0.5 size-5 shrink-0",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-semibold",
							children: "Прогноз не собран"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-1 text-sm leading-relaxed",
							children: serverError.message
						})] })]
					}) : null
				]
			}) : reportBody && report ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Report, {
				report,
				resultRef,
				onReset: reset,
				pro
			}) : null,
			phase !== "done" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("footer", {
				className: "mt-10 text-xs leading-relaxed text-subtle",
				children: "Оценка строится на базе исследования 600+ воронок Digital Applied. Не требует привязки карты."
			}) : null
		]
	});
}
function Report({ report, resultRef, onReset, pro }) {
	const [gateMessage, setGateMessage] = (0, import_react.useState)(null);
	const [paying, setPaying] = (0, import_react.useState)(false);
	const [visitsRaw, setVisitsRaw] = (0, import_react.useState)("10000");
	const [showImage, setShowImage] = (0, import_react.useState)(Boolean(report.public_report?.preview_image));
	const body = report.public_report;
	const categoryText = body ? `${readerText(body.category_label)} ${readerText(body.summary)}` : "";
	const zones = body ? body.zones.map((zone, index) => ({
		index,
		zone,
		view: presentedZone(zone)
	})) : [];
	const weakTitles = zones.filter(({ view }) => view.tone === "low" || view.tone === "mid").map(({ zone }) => zone.title);
	const loss = body ? lossView({
		category: categoryText,
		predictedLabel: body.predicted_conversion_rate,
		highLabel: body.range_high,
		medianLabel: body.niche_median,
		visitsRaw
	}) : {
		amount: "",
		detail: "",
		count: null,
		unit: null
	};
	const animatedLoss = useCountUp(loss.count);
	(0, import_react.useEffect)(() => {
		setShowImage(Boolean(body?.preview_image));
	}, [body?.preview_image]);
	if (!body) return null;
	const headline = "Сколько вы теряете на этом трафике";
	const payback = "Окупается с первого привлечённого клиента.";
	const verdict = verdictText({
		predictedLabel: body.predicted_conversion_rate,
		highLabel: body.range_high,
		medianLabel: body.niche_median,
		weakTitles
	});
	const offerLabel = `Забрать Pro-план${loss.count !== null && loss.unit ? ` и вернуть ~${formatInt(loss.count)} ${loss.unit}` : ""} за $19`;
	const sliderValue = Math.min(1e5, Math.max(1e3, Number(visitsRaw) || 1e4));
	function openCheckout() {
		setGateMessage(null);
		startCheckout();
	}
	async function startCheckout() {
		setPaying(true);
		setGateMessage(null);
		if (!report.report_id) {
			setGateMessage("Сначала дождитесь готового прогноза.");
			setPaying(false);
			return;
		}
		try {
			const payload = await (await fetch("/api/v1/payments/create-checkout", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					audit_id: report.report_id,
					target_url: report.input_url
				})
			})).json();
			if (payload.checkout_url && safeCheckoutUrl(payload.checkout_url)) {
				window.location.assign(payload.checkout_url);
				return;
			}
			setGateMessage(payload.error?.message ?? "Оплата не открылась. Деньги не списаны, отчёт остаётся закрытым.");
		} catch {
			setGateMessage("Не удалось связаться с оплатой. Деньги не списаны.");
		} finally {
			setPaying(false);
		}
	}
	const host = hostOf(report.input_url);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		ref: resultRef,
		tabIndex: -1,
		className: "step-in mt-6 outline-none",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: onReset,
					className: "press inline-flex h-11 items-center gap-1 text-sm font-semibold text-fg",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowLeft, {
						className: "size-4",
						"aria-hidden": "true"
					}), "Назад"]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "min-w-0 rounded-lg bg-chip-sand px-3 py-2 text-right text-xs font-semibold leading-snug text-fg",
					children: readerText(body.category_label)
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative mt-5 overflow-hidden rounded-lg shadow-card",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "aspect-[5/3] bg-chip-sky",
					children: showImage && body.preview_image ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
						src: body.preview_image,
						alt: "",
						onError: () => setShowImage(false),
						className: "size-full object-cover outline outline-1 -outline-offset-1 outline-fg/10"
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex h-full flex-col justify-between p-5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-xs font-semibold text-muted",
							children: "страница"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-3xl font-extrabold tracking-tight text-fg",
							children: host
						})]
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "glass absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-full px-3 py-2 shadow-card",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cn("rounded-full px-2.5 py-1 text-sm font-bold tabular-nums", BAND_CLASS[body.band]),
						children: displayPercent(body.predicted_conversion_rate)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "block text-xs font-semibold text-fg",
							children: "Оценка CR"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "block truncate text-xs text-muted",
							children: [
								"потенциал ",
								displayPercent(body.range_low),
								"–",
								displayPercent(body.range_high),
								body.niche_median !== "—" ? ` · норма ${displayPercent(body.niche_median)}` : ""
							]
						})]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-4 text-sm leading-relaxed text-fg",
				children: [
					"Ожидаемый потенциал: ",
					displayPercent(body.range_low),
					" – ",
					displayPercent(body.range_high),
					body.niche_median !== "—" ? ` · норма ниши ${displayPercent(body.niche_median)}` : "",
					". ",
					verdict
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "mt-8 text-lg font-bold text-fg",
				children: "Экспресс-диагностика"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-3 space-y-3",
				children: zones.map(({ zone, view }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
					className: "rounded-lg bg-surface p-4 shadow-card",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start justify-between gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "text-sm font-semibold text-fg",
							children: zone.title
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: cn("inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", BADGE_NAME[view.tone]),
							children: view.label
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-2 text-sm leading-relaxed text-muted",
						children: view.diagnosis
					})]
				}, zone.id))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-6 rounded-lg bg-surface p-4 shadow-card",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "grid size-10 shrink-0 place-items-center rounded-full bg-chip-sky text-accent",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, {
								className: "size-4",
								"aria-hidden": "true"
							})
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "text-lg font-bold leading-snug text-fg",
							children: headline
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "monthly-visits",
								className: "block text-sm font-semibold text-fg",
								children: "Визитов в месяц"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "mt-2 flex items-center gap-3",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "monthly-visits",
									inputMode: "numeric",
									autoComplete: "off",
									"aria-describedby": "loss-amount",
									value: visitsRaw ? formatInt(Number(visitsRaw)) : "",
									onChange: (event) => {
										setVisitsRaw(event.target.value.replace(/\D/g, "").slice(0, 8));
									},
									className: "h-12 w-full rounded-md bg-bg px-3 text-base font-semibold text-fg tabular-nums"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-sm text-muted",
									children: "визитов"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-4 flex h-11 items-center",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "range",
									min: 1e3,
									max: 1e5,
									step: 1e3,
									value: sliderValue,
									"aria-label": "Визиты в месяц",
									onChange: (event) => setVisitsRaw(event.target.value),
									className: "w-full"
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
								className: "mt-2 flex flex-wrap gap-2",
								children: TRAFFIC_PRESETS.map((preset) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
									type: "button",
									"aria-pressed": visitsRaw === String(preset),
									onClick: () => setVisitsRaw(String(preset)),
									className: cn("press h-11 rounded-full px-3 text-sm font-semibold tabular-nums", visitsRaw === String(preset) ? "bg-accent text-accent-fg" : "bg-bg text-fg"),
									children: formatInt(preset)
								}, preset))
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-5 rounded-md bg-low-bg px-4 py-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-xs font-semibold text-low",
								children: [
									"при объёме ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "tabular-nums",
										children: formatInt(Number(visitsRaw) || 0)
									}),
									" визитов"
								]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								id: "loss-amount",
								className: "mt-1 text-base font-bold leading-relaxed text-low",
								"aria-live": "polite",
								children: loss.count !== null && loss.unit ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
									"Теряете минимум: ~",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "tabular-nums",
										children: formatInt(animatedLoss)
									}),
									" ",
									loss.unit,
									" в месяц"
								] }) : loss.amount
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "mt-2 text-sm leading-relaxed text-muted",
								children: loss.detail
							})
						]
					}),
					pro ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "pro-print pro-reveal mt-5 space-y-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-sm font-semibold text-fg",
								children: ["Потенциал до ", readerText(pro.unlocked_potential_cr)]
							}),
							pro.action_items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
								className: "rounded-lg bg-bg p-4",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
										className: "text-base font-bold text-fg",
										children: readerText(item.title)
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 text-sm leading-relaxed text-muted",
										children: readerText(item.action)
									}),
									item.expected_lift ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "mt-2 text-sm font-semibold text-accent",
										children: readerText(item.expected_lift)
									}) : null
								]
							}, item.title)),
							pro.anti_patterns.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-bold text-fg",
								children: "Анти-паттерны"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "mt-2 space-y-2 text-sm leading-relaxed text-fg",
								children: pro.anti_patterns.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: readerText(item) }, item))
							})] }) : null,
							pro.ready_copy_formulas.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
								className: "text-sm font-bold text-fg",
								children: "Готовые формулировки"
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "mt-2 space-y-2 text-sm leading-relaxed text-fg",
								children: pro.ready_copy_formulas.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: readerText(item) }, item))
							})] }) : null,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								onClick: () => window.print(),
								className: "press no-print mt-2 flex h-14 w-full items-center justify-center rounded-full bg-accent text-sm font-semibold text-accent-fg",
								children: "Скачать Pro-отчёт в PDF"
							})
						]
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm font-semibold text-fg",
							children: "Что вы получите в Pro-плане"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
							className: "mt-3 list-none space-y-3 p-0 text-sm leading-relaxed text-fg",
							children: [
								"Готовое ТЗ для дизайнера и копирайтера: формулировки заголовка и схема первого экрана без расфокуса кнопок.",
								"Разбор ошибок под платный трафик: анти-паттерны, которые сольют бюджет, когда рекламу начнут масштабировать.",
								"План мобильной версии: пошаговый чеклист, чтобы вернуть людей, которые уходят с телефона."
							].map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "flex gap-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Check, {
									className: "mt-0.5 size-4 shrink-0 text-accent",
									"aria-hidden": "true"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item })]
							}, item))
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
							type: "button",
							disabled: paying,
							onClick: () => openCheckout(),
							className: "press mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-center text-sm font-semibold leading-snug text-accent-fg disabled:opacity-60",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "min-w-0 text-balance",
								children: paying ? "Открываем оплату…" : offerLabel
							}), paying ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ArrowRight, {
								className: "size-4 shrink-0",
								"aria-hidden": "true"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-3 text-center text-xs leading-relaxed text-muted",
							children: payback
						}),
						gateMessage ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-3 text-sm leading-relaxed text-muted",
							role: "status",
							children: gateMessage
						}) : null
					] })
				]
			}),
			pro ? null : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pro-floating-bar no-print",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "pro-bar-main",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "pro-price-block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "pro-label",
							children: "Pro-аудит"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "pro-amount",
							children: "$19"
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "pro-actions-block",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: paying,
							onClick: () => openCheckout(),
							className: "pro-btn-submit",
							children: paying ? "Открываем…" : "Забрать план"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							disabled: paying,
							onClick: () => openCheckout(),
							className: "pro-sub-link",
							children: "Оформить Pro-подписку"
						})]
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pro-bar-footer",
					children: payback
				})]
			})
		]
	});
}
var SplitComponent = AuditApp;
//#endregion
export { SplitComponent as component };
