import type { TemplateSemanticManifest } from "../../semantic/template-manifest";
import { baseManifest, itemHeaderRowPart } from "../../semantic/shared-parts";

export const umbreonSemanticManifest = baseManifest("umbreon", [itemHeaderRowPart]) satisfies TemplateSemanticManifest;
