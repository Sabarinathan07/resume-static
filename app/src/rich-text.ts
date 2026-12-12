// Resume descriptions are stored as HTML. The editor shows them as plain text, one line per paragraph:
//   - a line starting with "- " or "• " is a bullet
//   - **text** is bold
// and converts back on every keystroke, so people never have to write HTML.

const escapeHtml = (value: string) =>
	value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const inlineToHtml = (line: string) => escapeHtml(line).replaceAll(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");

const BULLET = /^\s*(?:[-•*]\s+)/;

export function textToHtml(text: string): string {
	const out: string[] = [];
	let list: string[] = [];
	const flush = () => {
		if (list.length) out.push(`<ul>${list.map((item) => `<li><p>${item}</p></li>`).join("")}</ul>`);
		list = [];
	};
	for (const raw of text.split("\n")) {
		const line = raw.trimEnd();
		if (BULLET.test(line)) {
			list.push(inlineToHtml(line.replace(BULLET, "")));
			continue;
		}
		flush();
		if (line.trim()) out.push(`<p>${inlineToHtml(line.trim())}</p>`);
	}
	flush();
	return out.join("");
}

function inlineToText(node: Node): string {
	if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
	if (!(node instanceof Element)) return "";
	if (node.tagName === "BR") return " ";
	const inner = [...node.childNodes].map(inlineToText).join("");
	if (node.tagName === "STRONG" || node.tagName === "B") return inner.trim() ? `**${inner}**` : inner;
	return inner;
}

export function htmlToText(html: string): string {
	if (!html.trim()) return "";
	const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
	const lines: string[] = [];
	const walk = (node: Node) => {
		if (!(node instanceof Element)) {
			const text = node.textContent?.trim();
			if (text) lines.push(text);
			return;
		}
		if (node.tagName === "UL" || node.tagName === "OL") {
			for (const li of node.children) if (li.tagName === "LI") lines.push(`- ${inlineToText(li).trim()}`);
			return;
		}
		if (/^(P|H[1-6]|DIV|BLOCKQUOTE)$/.test(node.tagName)) {
			const hasBlocks = [...node.children].some((child) => /^(P|UL|OL|DIV)$/.test(child.tagName));
			if (hasBlocks) node.childNodes.forEach(walk);
			else lines.push(inlineToText(node).trim());
			return;
		}
		lines.push(inlineToText(node).trim());
	};
	doc.body.childNodes.forEach(walk);
	return lines.filter((line, index) => line || lines[index - 1]).join("\n");
}
