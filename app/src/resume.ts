import type { PdfRequest, PdfResponse } from "./pdf.worker";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { parseJSONResume } from "@reactive-resume/import/json-resume";
import { parseReactiveResumeJSON } from "@reactive-resume/import/reactive-resume-json";
import { renderResumeWebPage } from "@reactive-resume/pdf/web-page";
import { parseResumeData } from "@reactive-resume/schema/resume/data";
import { defaultResumeData } from "@reactive-resume/schema/resume/default";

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

type Pending = { data: ResumeData; resolve(blob: Blob): void; reject(error: Error): void };

// undefined: not started yet; null: workers unavailable or the worker failed to start, so render on this thread.
let worker: Worker | null | undefined;
let nextId = 0;
const pending = new Map<number, Pending>();

const renderHere = async (data: ResumeData) =>
	(await import("@reactive-resume/pdf/browser")).createResumePdfBlob({ data });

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
		else request.resolve(data.blob);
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
export function createPdf(input: ResumeData): Promise<Blob> {
	const data = parseResumeData(input);
	const target = getWorker();
	if (!target) return renderHere(data);
	const id = ++nextId;
	return new Promise((resolve, reject) => {
		pending.set(id, { data, resolve, reject });
		target.postMessage({ id, data } satisfies PdfRequest);
	});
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
