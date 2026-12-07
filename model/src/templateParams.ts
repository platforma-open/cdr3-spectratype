import type { BlockParams } from "@platforma-open/milaboratories.cdr3-spectratype.kind";
import type { PlRef } from "@platforma-sdk/model";
import { plRefsEqual } from "@platforma-sdk/model";
import { initBlockData } from "./dataModel";
import type { BlockData } from "./types";

/**
 * The params a project exported as a template hands the block it seeds — the inverse of
 * {@link applyParams} over every field a user sets by hand.
 *
 * `subtitleLabel` does not travel: it is the dataset's label as the source project's result pool
 * shows it, a display cache rather than a setting. The seeded block shows the settings part of
 * the subtitle until the block is opened.
 *
 * The three graph-maker states do not travel either: they are the plotting component's own view
 * state, and a template pinning them would be pinning a camera position rather than an analysis.
 */
export function deriveTemplateParams(data: BlockData): BlockParams {
  return {
    datasetRef: data.datasetRef,
    filterRef: data.filterRef,
    lengthType: data.lengthType,
    scChain: data.scChain,
    weightedFlag: data.weightedFlag,
    customBlockLabel: data.customBlockLabel,
  };
}

/**
 * Puts params onto block data — the inverse of {@link deriveTemplateParams}. A block seeded by
 * params gets them on top of its defaults; a block reconfigured by them gets them on top of its
 * current data.
 *
 * Every field the params carry is written from them, and one they leave out is the default:
 * no dataset, no subset, amino acids, chain "A", weighted plots, no custom label.
 *
 * The three plot states are kept: they are the user's view of the plots, which the params do
 * not describe. `subtitleLabel` is the label of the dataset (or subset) it was read for, so it
 * is kept while the params pick the same one and cleared when they pick another; the UI fills
 * in the new label when the block is opened.
 */
export function applyParams(data: BlockData, params: BlockParams): BlockData {
  const defaults = initBlockData();
  const sameInput =
    refsEqual(data.datasetRef, params.datasetRef) && refsEqual(data.filterRef, params.filterRef);
  return {
    ...data,
    datasetRef: params.datasetRef,
    filterRef: params.filterRef,
    lengthType: params.lengthType ?? defaults.lengthType,
    scChain: params.scChain ?? defaults.scChain,
    weightedFlag: params.weightedFlag ?? defaults.weightedFlag,
    customBlockLabel: params.customBlockLabel ?? defaults.customBlockLabel,
    subtitleLabel: sameInput ? data.subtitleLabel : defaults.subtitleLabel,
  };
}

// Internals

/** The same comparison the UI uses to find the picked option: enrichments do not change it. */
function refsEqual(a: PlRef | undefined, b: PlRef | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return plRefsEqual(a, b, true);
}
