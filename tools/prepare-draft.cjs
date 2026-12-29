const { readFileSync, writeFileSync } = require("node:fs");
const {
  prepareGeneratorDraft: prepareDraft,
} = require("../dist/generator-draft.js");

if (require.main === module) {
  const [inputPath, outputPath] = process.argv.slice(2);
  try {
    if (!inputPath || !outputPath) {
      throw new Error("Pemakaian: npm run draft -- INPUT.json OUTPUT.json");
    }
    const draft = prepareDraft(JSON.parse(readFileSync(inputPath, "utf8")));
    writeFileSync(outputPath, JSON.stringify(draft, null, 2) + "\n", {
      flag: "wx",
    });
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { prepareDraft };
