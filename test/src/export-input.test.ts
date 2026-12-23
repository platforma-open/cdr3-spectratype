import { ML, awaitStableState, tplTest } from "@platforma-sdk/test";
import { deepStrictEqual, strictEqual } from "node:assert";

const sample = { name: "pl7.app/sampleId", type: "String" };
const key = {
  name: "pl7.app/vdj/clonotypeKey",
  type: "String",
  annotations: { "pl7.app/label": "Key" },
};
const specs = {
  labels: { kind: "PColumn", name: "pl7.app/label", valueType: "String", axesSpec: [sample] },
  abundance: {
    kind: "PColumn",
    name: "pl7.app/vdj/readCount",
    valueType: "Int",
    axesSpec: [sample, key],
  },
  first: { kind: "PColumn", name: "test/first", valueType: "String", axesSpec: [key] },
  second: { kind: "PColumn", name: "test/second", valueType: "String", axesSpec: [key] },
  subset: {
    kind: "PColumn",
    name: "pl7.app/tag",
    valueType: "Int",
    axesSpec: [key],
    annotations: { "pl7.app/isSubset": "true" },
  },
};

// Compare the actual TSV before processing. A shared key must survive in both samples.
tplTest.skipIf(!process.env.PL_ADDRESS)(
  "export-input with and without a subset",
  { timeout: 360000 },
  async ({ helper, driverKit }) => {
    const result = await helper.renderTemplate(
      false,
      { type: "from-file", path: "../workflow/dist/tengo/tpl/test.export-input.test.plj.gz" },
      ["plain", "filtered", "labels"],
      (tx) => {
        const column = (keyLength: number, data: Record<string, number | string>) => {
          const ref = tx.createStruct(
            { name: "PColumnData/Json", version: "1" },
            JSON.stringify({ keyLength, data }),
          );
          tx.lockInputs(ref);
          return ref;
        };
        return {
          specs: tx.createValue(ML.Pl.JsonObject, JSON.stringify(specs)),
          labels: column(1, { '["s1"]': "first", '["s2"]': "second" }),
          abundance: column(2, {
            '["s1","k1"]': 10,
            '["s1","k2"]': 5,
            '["s2","k2"]': 3,
            '["s2","k3"]': 7,
          }),
          first: column(1, { '["k1"]': "a", '["k2"]': "b", '["k3"]': "c" }),
          second: column(1, { '["k1"]': "x", '["k2"]': "y" }),
          subset: column(1, { '["k2"]': 1, '["k3"]': 1, '["k4"]': 1 }),
        };
      },
    );

    const checkRows = async (
      output: "plain" | "filtered" | "labels",
      expectedHeader: string,
      expected: string[],
    ) => {
      const handle = await awaitStableState(
        result.computeOutput(output, (acc, ctx) =>
          acc ? driverKit.blobDriver.getOnDemandBlob(acc.persist(), ctx).handle : undefined,
        ),
        300000,
      );
      const [header, ...data] = (await driverKit.blobDriver.getContent(handle!))
        .toString()
        .replace(/\r?\n$/, "")
        .split("\n");
      strictEqual(header, expectedHeader);
      deepStrictEqual(data.sort(), expected);
    };

    await checkRows("labels", "sampleId\tlabel", ["s1\tfirst", "s2\tsecond"]);
    await checkRows("plain", "pl7_app_vdj_clonotypeKey\tSample\tCDR3\tweight\tvGene", [
      "k1\ts1\ta\t10\tx",
      "k2\ts1\tb\t5\ty",
      "k2\ts2\tb\t3\ty",
      'k3\ts2\tc\t7\t""',
    ]);
    await checkRows("filtered", "Sample\tKey\tweight\tCDR3\tvGene", [
      "s1\tk2\t5\tb\ty",
      "s2\tk2\t3\tb\ty",
      "s2\tk3\t7\tc\t",
    ]);
  },
);
