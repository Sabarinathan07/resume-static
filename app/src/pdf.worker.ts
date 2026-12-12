/// <reference lib="webworker" />

import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { createResumePdfBlob } from "@reactive-resume/pdf/browser";

export type PdfRequest = { id: number; data: ResumeData };
export type PdfResponse = { id: number; blob: Blob; pages: number } | { id: number; error: string };

// Lays out the PDF off the main thread so the editor stays responsive.
self.addEventListener("message", async ({ data: request }: MessageEvent<PdfRequest>) => {
	try {
		let pages = 0;
		const blob = await createResumePdfBlob({
			data: request.data,
			onPageMap: (map) => {
				pages = map.pages.length;
			},
		});
		self.postMessage({ id: request.id, blob, pages } satisfies PdfResponse);
	} catch (error) {
		self.postMessage({
			id: request.id,
			error: error instanceof Error ? error.message : String(error),
		} satisfies PdfResponse);
	}
});
