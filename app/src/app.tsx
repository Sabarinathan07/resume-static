import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { Template } from "@reactive-resume/schema/templates";
import { useEffect, useMemo, useRef, useState } from "react";
import { sampleResumeData } from "@reactive-resume/schema/resume/sample";
import { isOnePageTemplate, templateLayouts, templateSchema } from "@reactive-resume/schema/templates";
import { Editor } from "./editor";
import type { OnePageFit } from "./resume";
import {
	clearSaved,
	download,
	emptyResume,
	fileBaseName,
	fitOnePage,
	importJson,
	isOnePage,
	loadSaved,
	MIN_BODY_SIZE,
	renderHtmlDocument,
	renderPdf,
	save,
	setOnePage,
	withFittedSizes,
} from "./resume";

type Panel = "edit" | "design" | "json";
type GalleryFilter = "all" | "one-page" | "ats";

/** The one-page fit for one version of the resume; stale once the resume changes. */
type Fit = { source: ResumeData; result: OnePageFit };

const TEMPLATES = templateSchema.options;

const toHex = (rgba: string) => {
	const match = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgba);
	if (!match) return "#000000";
	return `#${match
		.slice(1, 4)
		.map((part) => Number(part).toString(16).padStart(2, "0"))
		.join("")}`;
};
const toRgba = (hex: string) => {
	const value = Number.parseInt(hex.slice(1), 16);
	return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, 1)`;
};

export function App() {
	const [data, setData] = useState<ResumeData>(() => loadSaved() ?? structuredClone(sampleResumeData));
	const [panel, setPanel] = useState<Panel>("edit");
	const [html, setHtml] = useState("");
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [jsonText, setJsonText] = useState("");
	// Bumping this remounts the form, so its text areas re-read the data after an upload or reset.
	const [formKey, setFormKey] = useState(0);
	const fileInput = useRef<HTMLInputElement>(null);
	const [fit, setFit] = useState<Fit | null>(null);
	const [fitting, setFitting] = useState(false);
	const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>("all");
	const onePage = isOnePage(data);
	const currentFit = onePage && fit?.source === data ? fit.result : null;
	// The preview shows the fitted sizes, so it matches the PDF; the saved resume keeps the sizes the user chose.
	const previewData = useMemo(
		() => (onePage && fit ? withFittedSizes(data, fit.result.data) : data),
		[data, fit, onePage],
	);

	const replace = (next: ResumeData) => {
		setData(next);
		setFormKey((key) => key + 1);
	};

	useEffect(() => save(data), [data]);

	// One page: fit the resume shortly after each change (each try is a full PDF layout, so not on every keystroke).
	useEffect(() => {
		if (!onePage) {
			setFit(null);
			return;
		}
		let cancelled = false;
		const timer = setTimeout(() => {
			setFitting(true);
			fitOnePage(data)
				.then((result) => {
					if (!cancelled) setFit({ source: data, result });
				})
				.catch((reason: unknown) => {
					if (!cancelled) setError(`Couldn't fit the page: ${reason instanceof Error ? reason.message : String(reason)}`);
				})
				.finally(() => {
					if (!cancelled) setFitting(false);
				});
		}, 600);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [data, onePage]);

	// Redraw the HTML preview shortly after each change.
	useEffect(() => {
		let cancelled = false;
		const timer = setTimeout(() => {
			renderHtmlDocument(previewData)
				.then((document) => {
					if (cancelled) return;
					setHtml(document);
					setError(null);
				})
				.catch((reason: unknown) => {
					if (!cancelled) setError(reason instanceof Error ? reason.message : String(reason));
				});
		}, 250);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [previewData]);

	useEffect(() => {
		if (panel === "json") setJsonText(JSON.stringify(data, null, 2));
		// Only when the JSON panel opens; while it's open the text is the source.
	}, [panel]);

	const onUpload = async (file: File) => {
		try {
			replace(importJson(await file.text()));
			setError(null);
		} catch (reason) {
			setError(`Couldn't read ${file.name}: ${reason instanceof Error ? reason.message : String(reason)}`);
		}
	};

	const onPdf = async () => {
		setBusy(onePage ? "Fitting to one page…" : "Generating PDF…");
		try {
			if (onePage) {
				const result = currentFit ?? (await fitOnePage(data));
				setFit({ source: data, result });
				if (!result.fits) {
					setError(
						`This resume needs ${result.pages} pages even at ${MIN_BODY_SIZE} pt text, so no PDF was made. ` +
							(isOnePageTemplate(data.metadata.template)
								? "Shorten or hide some content, or pick a template that allows more than one page."
								: "Shorten or hide some content, or turn off “Fit to one page”."),
					);
				} else download(result.pdf.blob, `${fileBaseName(data)}.pdf`);
			} else {
				download((await renderPdf(data)).blob, `${fileBaseName(data)}.pdf`);
			}
		} catch (reason) {
			setError(`PDF failed: ${reason instanceof Error ? reason.message : String(reason)}`);
		}
		setBusy(null);
	};

	const setTemplate = (template: Template) =>
		setData((current) => {
			const next = structuredClone(current);
			next.metadata.template = template;
			// One-column templates read best with everything in the main column.
			const page = next.metadata.layout.pages[0];
			if (page && templateLayouts[template].columns === 1 && page.sidebar.length) {
				page.main = [...page.main, ...page.sidebar];
				page.sidebar = [];
				page.fullWidth = true;
			} else if (page && templateLayouts[template].columns === 2) {
				page.fullWidth = false;
			}
			return next;
		});

	return (
		<div className="app">
			<header className="bar">
				<strong className="brand">Resume Builder</strong>
				<span className="note">No sign-up. Your resume never leaves this browser.</span>
				<div className="actions">
					<input
						ref={fileInput}
						type="file"
						accept="application/json,.json"
						hidden
						onChange={(event) => {
							const file = event.target.files?.[0];
							if (file) void onUpload(file);
							event.target.value = "";
						}}
					/>
					<button type="button" onClick={() => fileInput.current?.click()}>
						Upload JSON
					</button>
					<button
						type="button"
						onClick={() =>
							download(
								new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
								`${fileBaseName(data)}.json`,
							)
						}
					>
						Save JSON
					</button>
					<button
						type="button"
						onClick={() => download(new Blob([html], { type: "text/html" }), `${fileBaseName(data)}.html`)}
					>
						Download HTML
					</button>
					{onePage && <FitStatus fit={currentFit} fitting={fitting || (fit?.source !== data && !busy)} />}
					<button type="button" className="primary" disabled={busy !== null} onClick={onPdf}>
						{busy ?? "Download PDF"}
					</button>
				</div>
			</header>

			{error && (
				<div className="error" role="alert">
					{error}
					<button type="button" onClick={() => setError(null)}>
						Dismiss
					</button>
				</div>
			)}

			<div className="main">
				<aside className="side">
					<nav className="tabs">
						{(["edit", "design", "json"] as const).map((name) => (
							<button key={name} type="button" className={panel === name ? "on" : ""} onClick={() => setPanel(name)}>
								{name === "edit" ? "Content" : name === "design" ? "Template" : "JSON"}
							</button>
						))}
					</nav>

					{panel === "edit" && (
						<>
							<Editor key={formKey} data={data} onChange={setData} />
							<div className="reset">
								<button type="button" onClick={() => replace(structuredClone(sampleResumeData))}>
									Load sample
								</button>
								<button
									type="button"
									className="danger"
									onClick={() => {
										clearSaved();
										replace(emptyResume());
									}}
								>
									Start blank
								</button>
							</div>
						</>
					)}

					{panel === "design" && (
						<div className="design">
							<div className="row">
								<label className="field">
									<span>Accent color</span>
									<input
										type="color"
										value={toHex(data.metadata.design.colors.primary)}
										onChange={(event) =>
											setData((current) => {
												const next = structuredClone(current);
												next.metadata.design.colors.primary = toRgba(event.target.value);
												return next;
											})
										}
									/>
								</label>
								<label className="field">
									<span>Paper</span>
									<select
										value={data.metadata.page.format}
										onChange={(event) =>
											setData((current) => {
												const next = structuredClone(current);
												next.metadata.page.format = event.target.value as "a4" | "letter";
												return next;
											})
										}
									>
										<option value="a4">A4</option>
										<option value="letter">US Letter</option>
									</select>
								</label>
								<label className="field">
									<span>Body text size</span>
									<input
										type="number"
										min={7}
										max={14}
										step={0.5}
										value={data.metadata.typography.body.fontSize}
										onChange={(event) =>
											setData((current) => {
												const next = structuredClone(current);
												next.metadata.typography.body.fontSize = Number(event.target.value) || 10;
												return next;
											})
										}
									/>
								</label>
							</div>
							<label className="toggle">
								<input
									type="checkbox"
									checked={onePage}
									disabled={isOnePageTemplate(data.metadata.template)}
									onChange={(event) => setData((current) => setOnePage(current, event.target.checked))}
								/>
								<span>
									<strong>Fit to one page</strong>
									{isOnePageTemplate(data.metadata.template)
										? " — always on for this template."
										: ` — shrinks text, spacing and margins (never below ${MIN_BODY_SIZE} pt) until the PDF is exactly one page.`}
								</span>
							</label>
							<div className="filters" role="group" aria-label="Filter templates">
								{(
									[
										["all", "All"],
										["one-page", "1 page"],
										["ats", "ATS-friendly"],
									] as const
								).map(([value, label]) => (
									<button
										key={value}
										type="button"
										className={galleryFilter === value ? "on" : ""}
										onClick={() => setGalleryFilter(value)}
									>
										{label}
									</button>
								))}
							</div>
							<div className="gallery">
								{TEMPLATES.filter(
									(template) =>
										galleryFilter === "all" ||
										(galleryFilter === "one-page" && isOnePageTemplate(template)) ||
										(galleryFilter === "ats" && templateLayouts[template].atsSafe),
								).map((template) => (
									<button
										key={template}
										type="button"
										className={data.metadata.template === template ? "tpl on" : "tpl"}
										onClick={() => setTemplate(template)}
									>
										<img src={`templates/${template}-small.webp`} alt="" loading="lazy" />
										<span>
											{template}
											<span className="badges">
												{isOnePageTemplate(template) ? <em className="one">1 page</em> : null}
												{templateLayouts[template].atsSafe ? <em>ATS</em> : null}
											</span>
										</span>
									</button>
								))}
							</div>
						</div>
					)}

					{panel === "json" && (
						<div className="json">
							<p>Full resume data. Edit here for anything the form doesn't cover, then apply.</p>
							<textarea spellCheck={false} value={jsonText} onChange={(event) => setJsonText(event.target.value)} />
							<button
								type="button"
								className="primary"
								onClick={() => {
									try {
										replace(importJson(jsonText));
										setError(null);
									} catch (reason) {
										setError(`Invalid JSON: ${reason instanceof Error ? reason.message : String(reason)}`);
									}
								}}
							>
								Apply JSON
							</button>
						</div>
					)}
				</aside>

				<section className="preview">
					{/* Sandboxed: the preview is static HTML, no scripts. */}
					<iframe title="Resume preview" sandbox="allow-same-origin" srcDoc={html} />
				</section>
			</div>
		</div>
	);
}

function FitStatus({ fit, fitting }: { fit: OnePageFit | null; fitting: boolean }) {
	if (fitting || !fit) return <span className="fit">Fitting to one page…</span>;
	if (!fit.fits)
		return (
			<span className="fit bad" title={`At the smallest text size (${fit.bodySize} pt) it still needs ${fit.pages} pages.`}>
				Too long for one page ({fit.pages} pages)
			</span>
		);
	return (
		<span className="fit ok" title={fit.shrunk ? "Text and spacing were reduced to fit." : "Fits without changes."}>
			1 page{fit.shrunk ? ` · ${fit.bodySize} pt text` : ""}
		</span>
	);
}
