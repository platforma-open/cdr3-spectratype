import { describe, expect, it } from "vitest";
import { kind } from "@platforma-open/milaboratories.cdr3-spectratype.kind";
import { initBlockData } from "./dataModel";
import { defaultSubtitle } from "./label";
import { applyParams, deriveTemplateParams } from "./templateParams";
import type { BlockData, BlockParams } from "./types";

/**
 * The three steps a project template actually takes between two blocks: the source block's
 * state is projected out, the file's params are read back by the kind, and the new block's
 * defaults get them. Anything one of the three drops is a setting the user has to make again.
 */
const transport = (params: BlockParams): BlockParams =>
  kind.parseInitializationParams(JSON.parse(JSON.stringify(params)));

const roundTrip = (data: BlockData): BlockData =>
  applyParams(initBlockData(), transport(deriveTemplateParams(data)));

const CONFIGURED: BlockData = {
  datasetRef: { __isRef: true, blockId: "b1", name: "pf/dataset" },
  filterRef: { __isRef: true, blockId: "b2", name: "labels.igg" },
  lengthType: "nucleotide",
  scChain: "B",
  customBlockLabel: "run 7",
  subtitleLabel: "Donor 3",
  weightedFlag: false,
  bubblePlotState: { title: "moved", template: "bubble", currentTab: null },
  vStackedBarPlotState: { title: "moved", template: "stackedBar", currentTab: "settings" },
  cdr3StackedBarPlotState: { title: "moved", template: "stackedBar", currentTab: "settings" },
};

describe("export -> apply", () => {
  it("carries every field a user set", () => {
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.datasetRef).toEqual(CONFIGURED.datasetRef);
    expect(seeded.filterRef).toEqual(CONFIGURED.filterRef);
    expect(seeded.lengthType).toBe(CONFIGURED.lengthType);
    expect(seeded.scChain).toBe(CONFIGURED.scChain);
    expect(seeded.weightedFlag).toBe(CONFIGURED.weightedFlag);
    expect(seeded.customBlockLabel).toBe(CONFIGURED.customBlockLabel);
  });

  it("is stable: seeding from the seeded block changes nothing", () => {
    const once = roundTrip(CONFIGURED);
    expect(roundTrip(once)).toEqual(once);
  });

  // `weightedFlag: false` and `customBlockLabel: ""` are the two values a `??` default would
  // silently overwrite on the way back in. They are ordinary states — the plots start weighted
  // and the subtitle starts empty — so the projection has to return them unchanged.
  it("carries the falsy values a default would swallow", () => {
    const seeded = roundTrip({ ...CONFIGURED, weightedFlag: false, customBlockLabel: "" });

    expect(seeded.weightedFlag).toBe(false);
    expect(seeded.customBlockLabel).toBe("");
  });

  it("survives a half-configured block, which the panel reaches and the projection must return", () => {
    const seeded = roundTrip({ ...CONFIGURED, datasetRef: undefined, customBlockLabel: "" });

    expect(seeded.datasetRef).toBeUndefined();
    expect(seeded.lengthType).toBe(CONFIGURED.lengthType);
    expect(seeded.scChain).toBe(CONFIGURED.scChain);
  });

  it("seeds a block with no params at all from the defaults", () => {
    const fresh = initBlockData();

    expect(fresh.datasetRef).toBeUndefined();
    expect(fresh.lengthType).toBe("aminoacid");
    expect(fresh.scChain).toBe("A");
    expect(fresh.weightedFlag).toBe(true);
    expect(fresh.customBlockLabel).toBe("");
  });

  it("leaves the dataset's label out, so the subtitle shows the settings part until a pick", () => {
    // The dataset's label comes from the source project's result pool; the seeded block gets it
    // back only when the user picks a dataset.
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.subtitleLabel).toBe("");
    expect(defaultSubtitle(seeded)).toBe("Nucleotide");
  });

  it("resets the plot view state rather than carrying it", () => {
    const seeded = roundTrip(CONFIGURED);

    expect(seeded.bubblePlotState.title).toBe("CDR3 V Spectratype");
    expect(seeded.bubblePlotState.currentTab).toBe("settings");
    expect(seeded.vStackedBarPlotState.currentTab).toBeNull();
    expect(seeded.cdr3StackedBarPlotState.currentTab).toBeNull();
  });
});

const DATASET_B = { __isRef: true as const, blockId: "b9", name: "pf/dataset" };

/** What the plotting component leaves in data, and the label the UI cached for the dataset. */
const VIEWED: BlockData = {
  ...CONFIGURED,
  subtitleLabel: "Donor 3 / IgG",
  bubblePlotState: { title: "zoomed", template: "bubble", currentTab: "axes" },
};

const DATA: [string, BlockData][] = [
  ["defaults", initBlockData()],
  ["a configured block", CONFIGURED],
  ["a block with view state and a cached label", VIEWED],
  ["a half-configured block", { ...CONFIGURED, datasetRef: undefined, filterRef: undefined }],
];

const PARAMS: [string, BlockParams][] = [
  ["no params", {}],
  ["the configured block's params", deriveTemplateParams(CONFIGURED)],
  ["another dataset, no subset", { datasetRef: DATASET_B, lengthType: "nucleotide" }],
  ["settings only", { scChain: "B", weightedFlag: false, customBlockLabel: "" }],
];

describe("applyParams", () => {
  describe.each(DATA)("on %s", (_label, data) => {
    it.each(PARAMS)("gives the params of the defaults with %s", (_p, params) => {
      const p = transport(params);
      expect(deriveTemplateParams(applyParams(data, p))).toEqual(
        deriveTemplateParams(applyParams(initBlockData(), p)),
      );
    });

    it("changes nothing when given the block's own params", () => {
      expect(applyParams(data, transport(deriveTemplateParams(data)))).toEqual(data);
    });
  });

  it("builds from the defaults what init built from the same params", () => {
    // What `init(params)` returned before the block declared `applyParams`: every param field
    // as given, the rest at the defaults.
    const params = transport(deriveTemplateParams(CONFIGURED));
    expect(applyParams(initBlockData(), params)).toEqual({
      ...initBlockData(),
      datasetRef: CONFIGURED.datasetRef,
      filterRef: CONFIGURED.filterRef,
      lengthType: "nucleotide",
      scChain: "B",
      weightedFlag: false,
      customBlockLabel: "run 7",
    });
    expect(applyParams(initBlockData(), transport({}))).toEqual(initBlockData());
  });

  it("keeps the plot view state", () => {
    const applied = applyParams(VIEWED, transport({ datasetRef: DATASET_B }));

    expect(applied.bubblePlotState).toEqual(VIEWED.bubblePlotState);
    expect(applied.vStackedBarPlotState).toEqual(VIEWED.vStackedBarPlotState);
    expect(applied.cdr3StackedBarPlotState).toEqual(VIEWED.cdr3StackedBarPlotState);
  });

  it("takes a field the params leave out as the default, not as the current value", () => {
    const applied = applyParams(VIEWED, transport({ datasetRef: VIEWED.datasetRef }));

    expect(applied.filterRef).toBeUndefined();
    expect(applied.lengthType).toBe("aminoacid");
    expect(applied.scChain).toBe("A");
    expect(applied.weightedFlag).toBe(true);
    expect(applied.customBlockLabel).toBe("");
  });

  it("keeps the cached dataset label while the params pick the same dataset and subset", () => {
    const applied = applyParams(
      VIEWED,
      transport({ ...deriveTemplateParams(VIEWED), scChain: "A" }),
    );

    expect(applied.subtitleLabel).toBe("Donor 3 / IgG");
  });

  it("clears the cached dataset label when the params pick another dataset or subset", () => {
    expect(applyParams(VIEWED, transport({ datasetRef: DATASET_B })).subtitleLabel).toBe("");
    expect(applyParams(VIEWED, transport({ datasetRef: VIEWED.datasetRef })).subtitleLabel).toBe(
      "",
    );
  });
});
