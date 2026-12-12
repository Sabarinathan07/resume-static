import type { TemplatePageProps } from "../../document";
import type { Style } from "../../forme/style-types";
import type { TemplateColorRoles, TemplateFeatures, TemplateStyleSlots } from "../shared/types";
import { useMemo } from "react";
import { Page, StyleSheet, View } from "#react-pdf-renderer";
import { useRender } from "../../context";
import { useRenderedSectionIds, useResolvedNode } from "../../semantic/context";
import { semanticNodeKeys } from "../../semantic/node-keys";
import { getPrimaryTint } from "../shared/color-helpers";
import { TemplateProvider } from "../shared/context";
import { filterSections } from "../shared/filtering";
import { getTemplateMetrics } from "../shared/metrics";
import { SemanticRegionView } from "../shared/primitives";
import { Section } from "../shared/sections";
import { composeStyles, headerNameLineHeight } from "../shared/styles";
import { createIconSlot, TemplateHeader, useTemplateBase } from "../shared/template-base";

/**
 * Umbreon: one page, plain black. Name and headline on the left with the contact details stacked on the right,
 * a thin rule under them, then a main column and a right sidebar. Section titles are uppercase with a solid rule,
 * skill keywords print as small outlined chips, and every accent is the text color, so the page stays black on white.
 */
type UmbreonStyles = Omit<TemplateStyleSlots, "page"> & {
	page: Style;
	header: Style;
	picture: Style;
	headerTitle: Style;
	headerIdentity: Style;
	headerName: Style;
	headerContactList: Style;
	headerContactItem: Style;
	body: Style;
	mainColumn: Style;
	sidebarColumn: Style;
};

type UmbreonTemplate = {
	colors: TemplateColorRoles;
	styles: UmbreonStyles;
};

const umbreonFeatures = {
	skillKeywordChips: true,
} satisfies TemplateFeatures;

export const UmbreonPage = ({ page, pageSize, pageMinHeightStyle, showHeader, pageNumber }: TemplatePageProps) => {
	const data = useRender();
	const pageNodeKey = semanticNodeKeys.page(pageNumber);
	const { style: semanticPageStyle, size: semanticPageSize, ...semanticPageProps } = useResolvedNode(pageNodeKey);
	const { metadata } = data;
	const { colors, styles } = useUmbreonTemplate();
	const metrics = getTemplateMetrics(metadata.page);
	const mainSections = useRenderedSectionIds(pageNodeKey, filterSections(page.main, data));
	const sidebarSections = useRenderedSectionIds(pageNodeKey, filterSections(page.sidebar, data));

	return (
		<Page
			{...semanticPageProps}
			size={semanticPageSize ?? pageSize}
			style={composeStyles(styles.page, pageMinHeightStyle, semanticPageStyle)}
		>
			<TemplateProvider pageNodeKey={pageNodeKey} styles={styles} colors={colors} features={umbreonFeatures}>
				{showHeader && (
					<TemplateHeader
						styles={{
							header: styles.header,
							picture: styles.picture,
							title: styles.headerTitle,
							identity: styles.headerIdentity,
							name: styles.headerName,
							contactList: styles.headerContactList,
							contactItem: styles.headerContactItem,
						}}
						contactListOutsideTitle
					/>
				)}

				<View style={composeStyles(styles.body, { columnGap: metrics.columnGap })}>
					<SemanticRegionView region="main" style={composeStyles(styles.mainColumn, { rowGap: metrics.sectionGap })}>
						{mainSections.map((section) => (
							<Section key={section} section={section} placement="main" />
						))}
					</SemanticRegionView>

					{!page.fullWidth && (
						<SemanticRegionView
							region="sidebar"
							style={composeStyles(styles.sidebarColumn, {
								width: `${metadata.layout.sidebarWidth}%`,
								rowGap: metrics.sectionGap,
							})}
						>
							{sidebarSections.map((section) => (
								<Section key={section} section={section} placement="sidebar" />
							))}
						</SemanticRegionView>
					)}
				</View>
			</TemplateProvider>
		</Page>
	);
};

const useUmbreonTemplate = (): UmbreonTemplate => {
	const { metadata, r, foreground, background, metrics, base } = useTemplateBase();

	return useMemo(() => {
		// Black on white: the text color draws every rule, accent and icon.
		const rule = getPrimaryTint(foreground, 0.2);
		const chipFill = getPrimaryTint(foreground, 0.03);
		const colors: TemplateColorRoles = { foreground, background, primary: foreground };

		const styles = StyleSheet.create({
			...base,
			page: {
				...base.page,
				flexDirection: "column",
				rowGap: metrics.headerGap,
				paddingHorizontal: metrics.page.paddingHorizontal,
				paddingVertical: metrics.page.paddingVertical,
			},
			header: {
				flexDirection: r.row,
				justifyContent: "space-between",
				alignItems: "flex-start",
				columnGap: metrics.gapX(1),
				paddingBottom: metrics.gapY(0.75),
				borderBottomWidth: 1,
				borderBottomColor: rule,
			},
			picture: {},
			headerTitle: {
				flex: 1,
			},
			headerIdentity: {
				...r.headerIdentity,
				rowGap: metrics.gapY(0.4),
			},
			headerName: {
				fontSize: metadata.typography.heading.fontSize * 1.75,
				fontWeight: "bold",
				lineHeight: headerNameLineHeight,
			},
			headerContactList: {
				flexDirection: "column",
				alignItems: r.rtl ? "flex-start" : "flex-end",
				rowGap: metrics.gapY(0.15),
			},
			headerContactItem: {
				flexDirection: r.row,
				alignItems: "center",
				columnGap: metrics.gapX(1 / 6),
			},
			body: {
				flexDirection: r.columns,
			},
			mainColumn: {
				flex: 1,
			},
			sidebarColumn: {
				flexShrink: 0,
			},
			section: {
				flexDirection: "column",
				rowGap: metrics.gapY(0.35),
			},
			sectionHeading: {
				textTransform: "uppercase",
				letterSpacing: 1,
				fontWeight: "bold",
				color: foreground,
				paddingBottom: metrics.gapY(0.2),
				borderBottomWidth: 1.25,
				borderBottomColor: foreground,
			},
			item: {
				rowGap: metrics.gapY(0.125),
			},
			levelContainer: {
				width: "100%",
			},
			levelItem: {
				borderColor: foreground,
			},
			levelItemActive: {
				backgroundColor: foreground,
			},
			keywordChips: {
				flexDirection: r.row,
				flexWrap: "wrap",
				gap: metrics.gapX(1 / 4),
				marginTop: metrics.gapY(0.1),
			},
			keywordChip: {
				borderWidth: 0.75,
				borderColor: rule,
				borderRadius: 3,
				backgroundColor: chipFill,
				paddingHorizontal: 4,
				paddingVertical: 1.5,
			},
		});

		return {
			colors,
			styles: {
				...styles,
				icon: createIconSlot({ metadata, accentFor: () => foreground }),
			} satisfies UmbreonStyles,
		};
	}, [metadata, r, metrics, base, foreground, background]);
};
