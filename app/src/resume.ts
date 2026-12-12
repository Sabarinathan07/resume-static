import type { PdfRequest, PdfResponse } from "./pdf.worker";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { parseJSONResume } from "@reactive-resume/import/json-resume";
import { parseReactiveResumeJSON } from "@reactive-resume/import/reactive-resume-json";
import { renderResumeWebPage } from "@reactive-resume/pdf/web-page";
import { parseResumeData } from "@reactive-resume/schema/resume/data";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";
import { isOnePageTemplate } from "@reactive-resume/schema/templates";

// Everything stays in this browser tab's localStorage. Nothing is ever sent to a server.
const STORAGE_KEY = "resume-builder:resume";

export const emptyResume = (): ResumeData => structuredClone(defaultResumeData);

export function loadSaved(): ResumeData | null {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		return raw ? (JSON.parse(raw) as ResumeData) : null;
	} catch {
		return null;
	}
}

export function save(data: ResumeData) {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
	} catch {
		// Private mode or a full quota: the resume still works for this visit.
	}
}

export function clearSaved() {
	localStorage.removeItem(STORAGE_KEY);
}

/** Reads an uploaded file: this app's own JSON export (Reactive Resume format) or a JSON Resume (jsonresume.org) file. */
export function importJson(text: string): ResumeData {
	const json: unknown = JSON.parse(text);
	if (json && typeof json === "object" && "basics" in json && "metadata" in json && "sections" in json) {
		return parseResumeData(json);
	}
	try {
		return parseReactiveResumeJSON(text);
	} catch {
		return parseJSONResume(text);
	}
}

/** The resume as a standalone HTML document (the same template the PDF uses), for the preview and the HTML download. */
export async function renderHtmlDocument(data: ResumeData): Promise<string> {
	const page = await renderResumeWebPage({ data: parseResumeData(data) });
	const title = data.basics.name ? `${data.basics.name} – Resume` : "Resume";
	const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
	return `<!doctype html><html lang="${page.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><style>
html{background:#eceae4}body{margin:0;padding:24px 12px}
.rr{box-sizing:border-box;max-width:820px;margin:0 auto;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.08),0 8px 24px rgba(0,0,0,.06);border-radius:4px;overflow:hidden}
@media print{html{background:#fff}body{padding:0}.rr{box-shadow:none;max-width:none}}
${page.css}</style></head><body><main class="rr">${page.html}</main></body></html>`;
}

export type RenderedPdf = { blob: Blob; pages: number };
type Pending = { data: ResumeData; resolve(result: RenderedPdf): void; reject(error: Error): void };

// undefined: not started yet; null: workers unavailable or the worker failed to start, so render on this thread.
let worker: Worker | null | undefined;
let nextId = 0;
const pending = new Map<number, Pending>();

const renderHere = async (data: ResumeData): Promise<RenderedPdf> => {
	let pages = 0;
	const blob = await (await import("@reactive-resume/pdf/browser")).createResumePdfBlob({
		data,
		onPageMap: (map) => {
			pages = map.pages.length;
		},
	});
	return { blob, pages };
};

function getWorker(): Worker | null {
	if (worker !== undefined) return worker;
	worker = null;
	if (typeof Worker === "undefined") return worker;
	try {
		worker = new Worker(new URL("./pdf.worker.ts", import.meta.url), { type: "module" });
	} catch {
		return worker;
	}
	worker.addEventListener("message", ({ data }: MessageEvent<PdfResponse>) => {
		const request = pending.get(data.id);
		if (!request) return;
		pending.delete(data.id);
		if ("error" in data) request.reject(new Error(data.error));
		else request.resolve({ blob: data.blob, pages: data.pages });
	});
	// Every render is caught inside the worker, so an error event means it couldn't start: render here instead.
	worker.addEventListener("error", () => {
		worker?.terminate();
		worker = null;
		for (const request of pending.values()) renderHere(request.data).then(request.resolve, request.reject);
		pending.clear();
	});
	return worker;
}

/** Builds the PDF in the browser with the WebAssembly engine, off the main thread when it can. */
export function renderPdf(input: ResumeData): Promise<RenderedPdf> {
	const data = parseResumeData(input);
	const target = getWorker();
	if (!target) return renderHere(data);
	const id = ++nextId;
	return new Promise((resolve, reject) => {
		pending.set(id, { data, resolve, reject });
		target.postMessage({ id, data } satisfies PdfRequest);
	});
}

// ── One page ────────────────────────────────────────────────────────────────────────────────────────────────────

/** Whether this resume must fit on one page: the user turned it on, or the template is a one-page template. */
export const isOnePage = (data: ResumeData) =>
	data.onePage === true || isOnePageTemplate(data.metadata.template);

export const setOnePage = (data: ResumeData, onePage: boolean): ResumeData => ({ ...data, onePage });

/** The smallest body text the fit will use; below this a resume stops being comfortable to read. */
export const MIN_BODY_SIZE = 7.5;
const MIN_LINE_HEIGHT = 1.15;

const round = (value: number, step = 0.1) => Math.round(value / step) * step;

/**
 * The resume squeezed by `scale` (0–1): text sizes, line height, margins and gaps shrink together, with floors so it
 * stays readable. Every authored page is merged into one, so the result has a single page to fill.
 */
function squeeze(data: ResumeData, scale: number): ResumeData {
	const next = structuredClone(data);
	const { typography, page, layout } = next.metadata;
	const pages = layout.pages;
	if (pages.length > 1) {
		layout.pages = [
			{
				fullWidth: pages.every((p) => p.fullWidth),
				main: pages.flatMap((p) => p.main),
				sidebar: pages.flatMap((p) => p.sidebar),
			},
		];
	}
	if (scale >= 1) return next;
	const bodyFloorScale = MIN_BODY_SIZE / data.metadata.typography.body.fontSize;
	const textScale = Math.max(scale, Math.min(1, bodyFloorScale));
	typography.body.fontSize = round(Math.max(MIN_BODY_SIZE, typography.body.fontSize * textScale));
	typography.heading.fontSize = round(Math.max(MIN_BODY_SIZE + 1, typography.heading.fontSize * textScale));
	typography.body.lineHeight = round(Math.max(MIN_LINE_HEIGHT, typography.body.lineHeight * (0.5 + scale / 2)), 0.05);
	typography.heading.lineHeight = round(Math.max(1.1, typography.heading.lineHeight * (0.5 + scale / 2)), 0.05);
	// Space gives way faster than text: it costs nothing to read.
	const space = scale * scale;
	page.marginX = round(Math.max(6, page.marginX * space), 1);
	page.marginY = round(Math.max(5, page.marginY * space), 1);
	page.gapX = round(Math.max(1, page.gapX * space), 0.5);
	page.gapY = round(Math.max(1, page.gapY * space), 0.5);
	return next;
}

export type OnePageFit =
	| { fits: true; data: ResumeData; pdf: RenderedPdf; bodySize: number; shrunk: boolean }
	| { fits: false; data: ResumeData; pdf: RenderedPdf; bodySize: number; pages: number };

/**
 * Finds the largest squeeze at which the resume prints on one page: the resume as written first, then a binary
 * search down to the readable floor. About 5–8 renders when it has to shrink, one when it already fits.
 */
export async function fitOnePage(data: ResumeData): Promise<OnePageFit> {
	const asWritten = squeeze(data, 1);
	const first = await renderPdf(asWritten);
	if (first.pages <= 1)
		return { fits: true, data: asWritten, pdf: first, bodySize: asWritten.metadata.typography.body.fontSize, shrunk: false };

	const floor = squeeze(data, 0);
	const smallest = await renderPdf(floor);
	if (smallest.pages > 1)
		return { fits: false, data: floor, pdf: smallest, bodySize: floor.metadata.typography.body.fontSize, pages: smallest.pages };

	// Invariant: `low` fits, `high` doesn't.
	let low = 0;
	let high = 1;
	let best = { data: floor, pdf: smallest };
	while (high - low > 0.03) {
		const mid = (low + high) / 2;
		const candidate = squeeze(data, mid);
		const pdf = await renderPdf(candidate);
		if (pdf.pages <= 1) {
			low = mid;
			best = { data: candidate, pdf };
		} else high = mid;
	}
	return { fits: true, ...best, bodySize: best.data.metadata.typography.body.fontSize, shrunk: true };
}

export function download(blob: Blob, fileName: string) {
	const url = URL.createObjectURL(blob);
	const anchor = Object.assign(document.createElement("a"), { href: url, download: fileName });
	document.body.append(anchor);
	anchor.click();
	anchor.remove();
	setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export const fileBaseName = (data: ResumeData) =>
	(data.basics.name.trim() || "resume").replaceAll(/[^\p{L}\p{N}]+/gu, "_").replace(/^_|_$/g, "") + "_Resume";

/** The current resume drawn at a fit's sizes, so the preview keeps up with typing while the next fit runs. */
export function withFittedSizes(data: ResumeData, fitted: ResumeData): ResumeData {
	const next = squeeze(data, 1);
	next.metadata.typography = structuredClone(fitted.metadata.typography);
	const { marginX, marginY, gapX, gapY } = fitted.metadata.page;
	Object.assign(next.metadata.page, { marginX, marginY, gapX, gapY });
	return next;
}
