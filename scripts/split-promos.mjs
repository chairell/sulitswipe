// Splits promos.json into one small file per bank (promos/<bank>.json) plus promos/index.json, so the app
// only downloads the banks it needs (your banks, or the edition's bank) instead of every promo.
// Run: node scripts/split-promos.mjs   (fetch-promos.mjs runs it after every update)
import { readFile, writeFile, mkdir, readdir, unlink } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("..", import.meta.url);

export async function splitPromos() {
  const d = JSON.parse(await readFile(new URL("promos.json", root), "utf8"));
  const dir = new URL("promos/", root);
  await mkdir(dir, { recursive: true });
  const byBank = {};
  for (const p of d.promos) (byBank[p.bank] ||= []).push(p);
  const banks = {};
  for (const [bank, list] of Object.entries(byBank)) {
    const file = `promos/${bank.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`;
    await writeFile(new URL(file, root), `{"bank":${JSON.stringify(bank)},"promos":[\n${list.map(p => JSON.stringify(p)).join(",\n")}\n]}\n`);
    banks[bank] = { file, count: list.length };
  }
  // Remove files for banks that no longer have promos.
  for (const f of await readdir(dir)) if (f != "index.json" && !Object.values(banks).some(b => b.file == "promos/" + f)) await unlink(new URL(f, dir));
  await writeFile(new URL("index.json", dir), JSON.stringify({ updated: d.updated, sources: d.sources, banks }, null, 1) + "\n");
  return banks;
}

if (process.argv[1] == fileURLToPath(import.meta.url)) {
  const banks = await splitPromos();
  console.log(Object.entries(banks).map(([b, x]) => `${b} ${x.count}`).join(", "));
}
