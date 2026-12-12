import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { useState } from "react";
import { htmlToText, textToHtml } from "./rich-text";

type Field = {
	key: string;
	label: string;
	kind?: "text" | "rich" | "keywords" | "url" | "date";
	wide?: boolean;
	placeholder?: string;
};

type SectionKey = keyof ResumeData["sections"];

// The fields each section's items show in the form. Anything else in the data is kept as-is.
const SECTION_FIELDS: { key: SectionKey; label: string; title: (item: Record<string, unknown>) => string; fields: Field[] }[] =
	[
		{
			key: "experience",
			label: "Experience",
			title: (item) => [item.position, item.company].filter(Boolean).join(" · ") as string,
			fields: [
				{ key: "position", label: "Position" },
				{ key: "company", label: "Company" },
				{ key: "location", label: "Location" },
				{ key: "period", label: "Period", kind: "date", placeholder: "Aug 2024 – Present" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "projects",
			label: "Projects",
			title: (item) => item.name as string,
			fields: [
				{ key: "name", label: "Name" },
				{ key: "period", label: "Period", kind: "date" },
				{ key: "website", label: "Website", kind: "url", wide: true },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "skills",
			label: "Skills",
			title: (item) => item.name as string,
			fields: [
				{ key: "name", label: "Name" },
				{ key: "proficiency", label: "Proficiency" },
				{ key: "keywords", label: "Keywords (comma separated)", kind: "keywords", wide: true },
			],
		},
		{
			key: "education",
			label: "Education",
			title: (item) => [item.degree, item.school].filter(Boolean).join(" · ") as string,
			fields: [
				{ key: "school", label: "School" },
				{ key: "degree", label: "Degree" },
				{ key: "area", label: "Area of study" },
				{ key: "grade", label: "Grade" },
				{ key: "location", label: "Location" },
				{ key: "period", label: "Period", kind: "date", placeholder: "2019 – 2023" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "certifications",
			label: "Certifications",
			title: (item) => item.title as string,
			fields: [
				{ key: "title", label: "Title" },
				{ key: "issuer", label: "Issuer" },
				{ key: "date", label: "Date", kind: "date" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "awards",
			label: "Awards",
			title: (item) => item.title as string,
			fields: [
				{ key: "title", label: "Title" },
				{ key: "awarder", label: "Awarder" },
				{ key: "date", label: "Date", kind: "date" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "profiles",
			label: "Profiles",
			title: (item) => item.network as string,
			fields: [
				{ key: "network", label: "Network", placeholder: "LinkedIn" },
				{ key: "username", label: "Username" },
				{ key: "website", label: "URL", kind: "url", wide: true },
			],
		},
		{
			key: "languages",
			label: "Languages",
			title: (item) => item.language as string,
			fields: [
				{ key: "language", label: "Language" },
				{ key: "fluency", label: "Fluency" },
			],
		},
		{
			key: "volunteer",
			label: "Volunteering",
			title: (item) => item.organization as string,
			fields: [
				{ key: "organization", label: "Organization" },
				{ key: "location", label: "Location" },
				{ key: "period", label: "Period", kind: "date" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "publications",
			label: "Publications",
			title: (item) => item.title as string,
			fields: [
				{ key: "title", label: "Title" },
				{ key: "publisher", label: "Publisher" },
				{ key: "date", label: "Date", kind: "date" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
		{
			key: "interests",
			label: "Interests",
			title: (item) => item.name as string,
			fields: [
				{ key: "name", label: "Name" },
				{ key: "keywords", label: "Keywords (comma separated)", kind: "keywords" },
			],
		},
		{
			key: "references",
			label: "References",
			title: (item) => item.name as string,
			fields: [
				{ key: "name", label: "Name" },
				{ key: "position", label: "Position" },
				{ key: "phone", label: "Phone" },
				{ key: "website", label: "Website", kind: "url" },
				{ key: "description", label: "Description", kind: "rich", wide: true },
			],
		},
	];

const emptyWebsite = { url: "", label: "", inlineLink: false };

function newItem(fields: Field[]): Record<string, unknown> {
	const item: Record<string, unknown> = { id: crypto.randomUUID(), hidden: false };
	for (const field of fields) {
		if (field.kind === "url") item[field.key] = { ...emptyWebsite };
		else if (field.kind === "keywords") item[field.key] = [];
		else item[field.key] = "";
	}
	// Fields the schema requires that the form doesn't show.
	item.icon ??= "";
	item.iconColor ??= "";
	item.level ??= 0;
	item.roles ??= [];
	item.website ??= { ...emptyWebsite };
	return item;
}

/** A textarea that edits HTML as plain lines ("- " for bullets, **bold**). */
function RichField({ value, onChange }: { value: string; onChange: (html: string) => void }) {
	const [text, setText] = useState(() => htmlToText(value));
	return (
		<textarea
			rows={Math.min(14, Math.max(3, text.split("\n").length + 1))}
			value={text}
			placeholder={"One line per paragraph.\n- Start a line with a dash for a bullet\n**bold** for emphasis"}
			onChange={(event) => {
				setText(event.target.value);
				onChange(textToHtml(event.target.value));
			}}
		/>
	);
}

function FieldInput({
	field,
	item,
	onChange,
}: {
	field: Field;
	item: Record<string, unknown>;
	onChange: (patch: Record<string, unknown>) => void;
}) {
	const value = item[field.key];
	let control;
	if (field.kind === "rich") {
		control = <RichField value={(value as string) ?? ""} onChange={(html) => onChange({ [field.key]: html })} />;
	} else if (field.kind === "url") {
		const website = (value as typeof emptyWebsite | undefined) ?? emptyWebsite;
		control = (
			<input
				type="url"
				placeholder="https://"
				value={website.url}
				onChange={(event) => onChange({ [field.key]: { ...website, url: event.target.value } })}
			/>
		);
	} else if (field.kind === "keywords") {
		control = (
			<input
				defaultValue={((value as string[]) ?? []).join(", ")}
				onChange={(event) =>
					onChange({
						[field.key]: event.target.value
							.split(",")
							.map((keyword) => keyword.trim())
							.filter(Boolean),
					})
				}
			/>
		);
	} else {
		control = (
			<input
				value={(value as string) ?? ""}
				placeholder={field.placeholder}
				// A typed date replaces the structured dates, which are re-read from the text on render.
				onChange={(event) =>
					onChange(
						field.kind === "date"
							? { [field.key]: event.target.value, dates: undefined }
							: { [field.key]: event.target.value },
					)
				}
			/>
		);
	}
	return (
		<label className={field.wide || field.kind === "rich" ? "field wide" : "field"}>
			<span>{field.label}</span>
			{control}
		</label>
	);
}

type Props = { data: ResumeData; onChange: (data: ResumeData) => void };

// Header links (LinkedIn, GitHub, …) are the resume's custom fields: an icon, the text shown and where it links.
const LINK_KINDS = [
	{ icon: "linkedin-logo", label: "LinkedIn", placeholder: "https://linkedin.com/in/username" },
	{ icon: "github-logo", label: "GitHub", placeholder: "https://github.com/username" },
	{ icon: "gitlab-logo", label: "GitLab", placeholder: "https://gitlab.com/username" },
	{ icon: "globe", label: "Portfolio", placeholder: "https://yourname.dev" },
	{ icon: "link", label: "Other link", placeholder: "https://" },
] as const;

/** What the header shows for a link: the address without its protocol, "www." or trailing slash. */
const displayText = (url: string) =>
	url
		.trim()
		.replace(/^https?:\/\//i, "")
		.replace(/^www\./i, "")
		.replace(/\/+$/, "");

function LinksEditor({ data, update }: { data: ResumeData; update: (recipe: (draft: ResumeData) => void) => void }) {
	const fields = data.basics.customFields;
	const add = (icon: string) =>
		update((draft) => {
			draft.basics.customFields.push({ id: crypto.randomUUID(), icon, text: "", link: "" });
		});

	return (
		<div className="links">
			<span className="links-label">Links in the header</span>
			{fields.map((field, index) => {
				const kind = LINK_KINDS.find((candidate) => candidate.icon === field.icon) ?? LINK_KINDS[4];
				// Text the user typed themselves stays; text that only mirrors the address follows it.
				const textFollowsUrl = !field.text || field.text === displayText(field.link);
				return (
					<div key={field.id} className="link-row">
						<select
							value={kind.icon}
							aria-label="Link type"
							onChange={(event) =>
								update((draft) => {
									const target = draft.basics.customFields[index];
									if (target) target.icon = event.target.value;
								})
							}
						>
							{LINK_KINDS.map((option) => (
								<option key={option.icon} value={option.icon}>
									{option.label}
								</option>
							))}
						</select>
						<input
							type="url"
							aria-label={`${kind.label} URL`}
							placeholder={kind.placeholder}
							value={field.link}
							onChange={(event) =>
								update((draft) => {
									const target = draft.basics.customFields[index];
									if (!target) return;
									target.link = event.target.value;
									if (textFollowsUrl) target.text = displayText(event.target.value);
								})
							}
						/>
						<input
							aria-label="Text shown"
							placeholder="Text shown"
							value={field.text}
							onChange={(event) =>
								update((draft) => {
									const target = draft.basics.customFields[index];
									if (target) target.text = event.target.value;
								})
							}
						/>
						<button
							type="button"
							className="danger"
							title="Remove link"
							onClick={() =>
								update((draft) => {
									draft.basics.customFields.splice(index, 1);
								})
							}
						>
							✕
						</button>
					</div>
				);
			})}
			<div className="link-add">
				{LINK_KINDS.slice(0, 2)
					.filter((kind) => !fields.some((field) => field.icon === kind.icon))
					.map((kind) => (
						<button key={kind.icon} type="button" onClick={() => add(kind.icon)}>
							+ {kind.label}
						</button>
					))}
				<button type="button" onClick={() => add("link")}>
					+ Other link
				</button>
			</div>
		</div>
	);
}

export function Editor({ data, onChange }: Props) {
	const update = (recipe: (draft: ResumeData) => void) => {
		const next = structuredClone(data);
		recipe(next);
		onChange(next);
	};

	const basics = data.basics;
	const basicField = (key: "name" | "headline" | "email" | "phone" | "location", label: string) => (
		<label className="field">
			<span>{label}</span>
			<input
				value={basics[key]}
				onChange={(event) =>
					update((draft) => {
						draft.basics[key] = event.target.value;
					})
				}
			/>
		</label>
	);

	return (
		<div className="editor">
			<details open className="card">
				<summary>Basics</summary>
				<div className="grid">
					{basicField("name", "Full name")}
					{basicField("headline", "Headline")}
					{basicField("email", "Email")}
					{basicField("phone", "Phone")}
					{basicField("location", "Location")}
					<label className="field">
						<span>Website</span>
						<input
							type="url"
							placeholder="https://"
							value={basics.website.url}
							onChange={(event) =>
								update((draft) => {
									draft.basics.website.url = event.target.value;
								})
							}
						/>
					</label>
				</div>
				<LinksEditor data={data} update={update} />
			</details>

			<details open className="card">
				<summary>Summary</summary>
				<label className="field wide">
					<RichField
						value={data.summary.content}
						onChange={(html) =>
							update((draft) => {
								draft.summary.content = html;
							})
						}
					/>
				</label>
			</details>

			{SECTION_FIELDS.map((section) => {
				const items = data.sections[section.key].items as unknown as Record<string, unknown>[];
				return (
					<details key={section.key} className="card" open={items.length > 0 && section.key === "experience"}>
						<summary>
							{section.label}
							<span className="count">{items.length || ""}</span>
						</summary>
						<label className="field inline">
							<span>Section title</span>
							<input
								placeholder={section.label}
								value={data.sections[section.key].title}
								onChange={(event) =>
									update((draft) => {
										draft.sections[section.key].title = event.target.value;
									})
								}
							/>
						</label>
						{items.map((item, index) => (
							<details key={item.id as string} className="item">
								<summary>
									<span className={item.hidden ? "muted" : ""}>{section.title(item) || "Untitled"}</span>
									<span className="item-actions" onClick={(event) => event.preventDefault()}>
										<button
											type="button"
											title="Move up"
											disabled={index === 0}
											onClick={() =>
												update((draft) => {
													const list = draft.sections[section.key].items as unknown[];
													[list[index - 1], list[index]] = [list[index], list[index - 1]];
												})
											}
										>
											↑
										</button>
										<button
											type="button"
											title="Move down"
											disabled={index === items.length - 1}
											onClick={() =>
												update((draft) => {
													const list = draft.sections[section.key].items as unknown[];
													[list[index + 1], list[index]] = [list[index], list[index + 1]];
												})
											}
										>
											↓
										</button>
										<button
											type="button"
											title={item.hidden ? "Show on resume" : "Hide from resume"}
											onClick={() =>
												update((draft) => {
													const target = draft.sections[section.key].items[index] as { hidden: boolean };
													target.hidden = !target.hidden;
												})
											}
										>
											{item.hidden ? "Show" : "Hide"}
										</button>
										<button
											type="button"
											title="Delete"
											className="danger"
											onClick={() =>
												update((draft) => {
													(draft.sections[section.key].items as unknown[]).splice(index, 1);
												})
											}
										>
											✕
										</button>
									</span>
								</summary>
								<div className="grid">
									{section.fields.map((field) => (
										<FieldInput
											key={field.key}
											field={field}
											item={item}
											onChange={(patch) =>
												update((draft) => {
													const target = draft.sections[section.key].items[index] as Record<string, unknown>;
													for (const [key, value] of Object.entries(patch)) {
														if (value === undefined) delete target[key];
														else target[key] = value;
													}
												})
											}
										/>
									))}
								</div>
							</details>
						))}
						<button
							type="button"
							className="add"
							onClick={() =>
								update((draft) => {
									(draft.sections[section.key].items as unknown[]).push(newItem(section.fields));
								})
							}
						>
							+ Add {section.label.toLowerCase()}
						</button>
					</details>
				);
			})}
		</div>
	);
}
