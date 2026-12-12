import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { fontList } from "@reactive-resume/fonts";

type Props = { data: ResumeData; onChange: (recipe: (draft: ResumeData) => void) => void };

type Weight = "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900";
const FAMILIES = fontList.map((font) => font.family);
const SUGGESTED = ["Inter", "IBM Plex Sans", "Source Sans 3", "Lato", "Source Serif 4", "Lora", "EB Garamond", "Merriweather"];

/** The weights to load for a family: the ones asked for that it has, else the closest it has. */
function weightsFor(family: string, wanted: Weight[]): Weight[] {
	const available = (fontList.find((font) => font.family === family)?.weights ?? ["400", "700"]) as Weight[];
	const picked = wanted.map((weight) =>
		available.reduce((best, candidate) =>
			Math.abs(Number(candidate) - Number(weight)) < Math.abs(Number(best) - Number(weight)) ? candidate : best,
		),
	);
	return [...new Set(picked)];
}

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

const SECTION_LABELS: Record<string, string> = {
	summary: "Summary",
	experience: "Experience",
	education: "Education",
	projects: "Projects",
	skills: "Skills",
	certifications: "Certifications",
	awards: "Awards",
	languages: "Languages",
	interests: "Interests",
	profiles: "Profiles",
	publications: "Publications",
	volunteer: "Volunteering",
	references: "References",
};

function NumberField(props: {
	label: string;
	value: number;
	min: number;
	max: number;
	step: number;
	unit?: string;
	onChange: (value: number) => void;
}) {
	return (
		<label className="field">
			<span>
				{props.label}
				{props.unit ? ` (${props.unit})` : ""}
			</span>
			<input
				type="number"
				min={props.min}
				max={props.max}
				step={props.step}
				value={props.value}
				onChange={(event) => {
					const value = Number(event.target.value);
					if (Number.isFinite(value)) props.onChange(Math.min(props.max, Math.max(props.min, value)));
				}}
			/>
		</label>
	);
}

function FontField({ label, value, onChange }: { label: string; value: string; onChange: (family: string) => void }) {
	return (
		<label className="field">
			<span>{label}</span>
			<input
				list="font-families"
				value={value}
				onChange={(event) => {
					if (FAMILIES.includes(event.target.value)) onChange(event.target.value);
				}}
				onBlur={(event) => {
					if (!FAMILIES.includes(event.target.value)) event.target.value = value;
				}}
			/>
		</label>
	);
}

/** Every format setting the engine supports: fonts, sizes, colors, spacing, entries and where each section goes. */
export function DesignPanel({ data, onChange }: Props) {
	const { typography, page, design, layout } = data.metadata;
	const pageLayout = layout.pages[0] ?? { fullWidth: false, main: [], sidebar: [] };
	const entry = design.entry ?? { layout: "stacked", lead: "organization", accent: "none" };
	const placedIds = new Set([...pageLayout.main, ...pageLayout.sidebar]);
	const unplaced = Object.keys(SECTION_LABELS).filter((id) => !placedIds.has(id));

	const moveSection = (id: string, to: "main" | "sidebar" | "hidden") =>
		onChange((draft) => {
			const target = draft.metadata.layout.pages[0];
			if (!target) return;
			target.main = target.main.filter((section) => section !== id);
			target.sidebar = target.sidebar.filter((section) => section !== id);
			if (to !== "hidden") target[to].push(id);
			// More pages would split the layout; this panel edits one.
			draft.metadata.layout.pages = [target];
		});

	const reorder = (column: "main" | "sidebar", index: number, delta: -1 | 1) =>
		onChange((draft) => {
			const list = draft.metadata.layout.pages[0]?.[column];
			if (!list) return;
			const other = index + delta;
			if (other < 0 || other >= list.length) return;
			[list[index], list[other]] = [list[other] as string, list[index] as string];
		});

	const sectionLabel = (id: string) =>
		SECTION_LABELS[id] ?? data.customSections.find((section) => section.id === id)?.title ?? id;

	return (
		<div className="design-panel">
			<datalist id="font-families">
				{SUGGESTED.map((family) => (
					<option key={`s-${family}`} value={family} />
				))}
				{FAMILIES.filter((family) => !SUGGESTED.includes(family)).map((family) => (
					<option key={family} value={family} />
				))}
			</datalist>

			<details open className="card">
				<summary>Fonts</summary>
				<div className="grid">
					<FontField
						label="Body font"
						value={typography.body.fontFamily}
						onChange={(family) =>
							onChange((draft) => {
								draft.metadata.typography.body.fontFamily = family;
								draft.metadata.typography.body.fontWeights = weightsFor(family, ["400", "600"]);
							})
						}
					/>
					<FontField
						label="Heading font"
						value={typography.heading.fontFamily}
						onChange={(family) =>
							onChange((draft) => {
								draft.metadata.typography.heading.fontFamily = family;
								draft.metadata.typography.heading.fontWeights = weightsFor(family, ["700"]);
							})
						}
					/>
					<NumberField
						label="Body size"
						unit="pt"
						value={typography.body.fontSize}
						min={6}
						max={16}
						step={0.5}
						onChange={(value) => onChange((draft) => void (draft.metadata.typography.body.fontSize = value))}
					/>
					<NumberField
						label="Heading size"
						unit="pt"
						value={typography.heading.fontSize}
						min={8}
						max={24}
						step={0.5}
						onChange={(value) => onChange((draft) => void (draft.metadata.typography.heading.fontSize = value))}
					/>
					<NumberField
						label="Line height"
						value={typography.body.lineHeight}
						min={1}
						max={2.5}
						step={0.05}
						onChange={(value) => onChange((draft) => void (draft.metadata.typography.body.lineHeight = value))}
					/>
					<label className="field">
						<span>Bold weight</span>
						<select
							value={typography.body.fontWeights.at(-1) ?? "600"}
							onChange={(event) =>
								onChange((draft) => {
									const body = draft.metadata.typography.body;
									body.fontWeights = weightsFor(body.fontFamily, ["400", event.target.value as Weight]);
								})
							}
						>
							<option value="500">Medium (500)</option>
							<option value="600">Semibold (600)</option>
							<option value="700">Bold (700)</option>
						</select>
					</label>
				</div>
			</details>

			<details className="card">
				<summary>Colors</summary>
				<div className="grid three">
					{(
						[
							["text", "Text"],
							["primary", "Accent"],
							["background", "Background"],
						] as const
					).map(([key, label]) => (
						<label key={key} className="field">
							<span>{label}</span>
							<input
								type="color"
								value={toHex(design.colors[key])}
								onChange={(event) =>
									onChange((draft) => void (draft.metadata.design.colors[key] = toRgba(event.target.value)))
								}
							/>
						</label>
					))}
				</div>
			</details>

			<details className="card">
				<summary>Page & spacing</summary>
				<div className="grid">
					<label className="field">
						<span>Paper</span>
						<select
							value={page.format}
							onChange={(event) =>
								onChange((draft) => void (draft.metadata.page.format = event.target.value as "a4" | "letter"))
							}
						>
							<option value="a4">A4</option>
							<option value="letter">US Letter</option>
						</select>
					</label>
					<label className="field">
						<span>Date format</span>
						<select
							value={page.dateFormat ?? "short"}
							onChange={(event) =>
								onChange(
									(draft) =>
										void (draft.metadata.page.dateFormat = event.target.value as "short" | "long" | "numeric" | "iso"),
								)
							}
						>
							<option value="short">Jan 2024</option>
							<option value="long">January 2024</option>
							<option value="numeric">01/2024</option>
							<option value="iso">2024-01</option>
						</select>
					</label>
					<NumberField
						label="Side margins"
						unit="pt"
						value={page.marginX}
						min={0}
						max={60}
						step={1}
						onChange={(value) => onChange((draft) => void (draft.metadata.page.marginX = value))}
					/>
					<NumberField
						label="Top/bottom margins"
						unit="pt"
						value={page.marginY}
						min={0}
						max={60}
						step={1}
						onChange={(value) => onChange((draft) => void (draft.metadata.page.marginY = value))}
					/>
					<NumberField
						label="Space between sections"
						unit="pt"
						value={page.gapY}
						min={0}
						max={30}
						step={0.5}
						onChange={(value) => onChange((draft) => void (draft.metadata.page.gapY = value))}
					/>
					<NumberField
						label="Space between columns"
						unit="pt"
						value={page.gapX}
						min={0}
						max={30}
						step={0.5}
						onChange={(value) => onChange((draft) => void (draft.metadata.page.gapX = value))}
					/>
					<NumberField
						label="Sidebar width"
						unit="%"
						value={layout.sidebarWidth}
						min={10}
						max={50}
						step={1}
						onChange={(value) => onChange((draft) => void (draft.metadata.layout.sidebarWidth = value))}
					/>
				</div>
				<div className="checks">
					{(
						[
							["hideIcons", "Hide contact & item icons"],
							["hideSectionIcons", "Hide section heading icons"],
							["hideLinkUnderline", "No link underlines"],
						] as const
					).map(([key, label]) => (
						<label key={key}>
							<input
								type="checkbox"
								checked={page[key]}
								onChange={(event) => onChange((draft) => void (draft.metadata.page[key] = event.target.checked))}
							/>
							{label}
						</label>
					))}
				</div>
			</details>

			<details className="card">
				<summary>Entries</summary>
				<div className="grid">
					<label className="field">
						<span>Header layout</span>
						<select
							value={entry.layout}
							onChange={(event) =>
								onChange((draft) => {
									draft.metadata.design.entry = { ...entry, layout: event.target.value as typeof entry.layout };
								})
							}
						>
							<option value="stacked">Stacked (title / subtitle, dates right)</option>
							<option value="inline">One line</option>
							<option value="compact">Compact</option>
							<option value="date-column">Date column</option>
							<option value="eyebrow">Eyebrow</option>
						</select>
					</label>
					<label className="field">
						<span>Lead with</span>
						<select
							value={entry.lead}
							onChange={(event) =>
								onChange((draft) => {
									draft.metadata.design.entry = { ...entry, lead: event.target.value as typeof entry.lead };
								})
							}
						>
							<option value="role">Job title / degree</option>
							<option value="organization">Company / school</option>
						</select>
					</label>
					<label className="field">
						<span>Accent</span>
						<select
							value={entry.accent}
							onChange={(event) =>
								onChange((draft) => {
									draft.metadata.design.entry = { ...entry, accent: event.target.value as typeof entry.accent };
								})
							}
						>
							<option value="none">None</option>
							<option value="rule">Rule under header</option>
							<option value="bar">Bar at the side</option>
							<option value="band">Shaded band</option>
						</select>
					</label>
					<label className="field">
						<span>Skill keywords</span>
						<select
							value={data.sections.skills.keywordLayout}
							onChange={(event) =>
								onChange(
									(draft) => void (draft.sections.skills.keywordLayout = event.target.value as "inline" | "list"),
								)
							}
						>
							<option value="inline">Inline</option>
							<option value="list">One per line</option>
						</select>
					</label>
				</div>
			</details>

			<details open className="card">
				<summary>Sections</summary>
				<p className="hint">Choose the column for each section and its order.</p>
				{(["main", "sidebar"] as const).map((column) => (
					<div key={column} className="section-column">
						<h4>{column === "main" ? "Main column" : pageLayout.fullWidth ? "Sidebar (hidden: one column)" : "Sidebar"}</h4>
						{pageLayout[column].map((id, index) => (
							<div key={id} className="section-row">
								<span>{sectionLabel(id)}</span>
								<button type="button" title="Move up" disabled={index === 0} onClick={() => reorder(column, index, -1)}>
									↑
								</button>
								<button
									type="button"
									title="Move down"
									disabled={index === pageLayout[column].length - 1}
									onClick={() => reorder(column, index, 1)}
								>
									↓
								</button>
								<select value={column} onChange={(event) => moveSection(id, event.target.value as "main" | "sidebar" | "hidden")}>
									<option value="main">Main</option>
									<option value="sidebar">Sidebar</option>
									<option value="hidden">Hidden</option>
								</select>
							</div>
						))}
						{pageLayout[column].length === 0 && <p className="hint">Empty</p>}
					</div>
				))}
				{unplaced.length > 0 && (
					<div className="section-column">
						<h4>Not on the page</h4>
						{unplaced.map((id) => (
							<div key={id} className="section-row">
								<span className="muted-text">{sectionLabel(id)}</span>
								<button type="button" onClick={() => moveSection(id, "main")}>
									+ Main
								</button>
								<button type="button" onClick={() => moveSection(id, "sidebar")}>
									+ Sidebar
								</button>
							</div>
						))}
					</div>
				)}
				<label className="checks">
					<input
						type="checkbox"
						checked={pageLayout.fullWidth}
						onChange={(event) =>
							onChange((draft) => {
								const target = draft.metadata.layout.pages[0];
								if (target) target.fullWidth = event.target.checked;
							})
						}
					/>
					One column (no sidebar)
				</label>
			</details>
		</div>
	);
}
