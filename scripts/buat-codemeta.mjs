// Menyelaraskan codemeta.json dengan metadata pada CITATION.cff.
import { readFileSync, writeFileSync } from "node:fs";

const akar = (nama) => new URL(`../${nama}`, import.meta.url);
const cff = readFileSync(akar("CITATION.cff"), "utf8").replace(/\r\n/g, "\n");

const nilai = (kunci) => cff.match(new RegExp(`^${kunci}: "?(.*?)"?$`, "m"))[1];
const abstrak = cff.match(/^abstract: >-\n((?: {2}.*\n)+)/m)[1].trim().split(/\s+/).join(" ");
const kataKunci = [...cff.match(/^keywords:\n((?: {2}- .*\n)+)/m)[1].matchAll(/- (.*)/g)].map(
  (m) => m[1],
);

const meta = {
  "@context": "https://doi.org/10.5063/schema/codemeta-2.0",
  "@type": "SoftwareSourceCode",
  name: nilai("title"),
  description: abstrak,
  version: nilai("version"),
  datePublished: nilai("date-released"),
  codeRepository: nilai("repository-code"),
  url: nilai("url"),
  license: ["https://spdx.org/licenses/MIT", "https://spdx.org/licenses/CC-BY-4.0"],
  author: [{ "@type": "Person", givenName: "M.", familyName: "Badaruddin" }],
  keywords: kataKunci,
  programmingLanguage: "TypeScript",
  runtimePlatform: "Peramban web modern",
  softwareRequirements: ["react", "@tanstack/react-start", "vite", "tailwindcss"],
  relatedLink: [
    "https://github.com/badaruddin-arete/etika-bantuan-api",
    "https://doi.org/10.5281/zenodo.25110546",
  ],
  inLanguage: "id",
};

writeFileSync(akar("codemeta.json"), `${JSON.stringify(meta, null, 2)}\n`);
