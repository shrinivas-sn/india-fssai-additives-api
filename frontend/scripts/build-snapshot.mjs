import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FssaiService } from '../../backend/src/fssai-service.js';

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outPath = path.join(frontendDir, 'src', 'generated', 'snapshot.json');

const fssai = new FssaiService();
const topCategories = fssai.queryCategories({ level: '1', limit: 20 }).items.map((c) => ({
  ...c,
  direct_provision_count: (fssai.provisionsByCat.get(c.code) || []).length,
  child_count: (fssai.childrenMap.get(c.code) || []).length,
}));

const featuredInsCodes = ['211', '319', '320', '321', '322(i)', '330', '415', '950', '951', '955', '960', '150c'];
const featuredAdditives = featuredInsCodes
  .filter((ins) => fssai.additiveMap.has(ins))
  .map((ins) => {
    const profile = fssai.getAdditive(ins);
    return {
      ...profile,
      provisions: profile.provisions.slice(0, 12),
    };
  });

const sampleCategoryLookup = fssai.getCategoryAdditives('1.1.2', { limit: 15 });

const snapshot = {
  meta: fssai.provenance(),
  top_categories: topCategories,
  featured_additives: featuredAdditives,
  sample_category_lookup: sampleCategoryLookup,
};

await fs.mkdir(path.dirname(outPath), { recursive: true });
await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`);

const insList = {
  meta: fssai.provenance(),
  additives: fssai.additives.map((a) => ({
    ins: a.ins,
    name: a.name,
    groups: a.groups || [],
    gmp_table: Boolean(a.gmp_table),
    provision_count: a.provision_count || 0,
  })),
};

await fs.writeFile(
  path.join(frontendDir, 'src', 'generated', 'ins-number-list.json'),
  `${JSON.stringify(insList, null, 2)}\n`,
);
console.log(
  `[snapshot] Wrote ${topCategories.length} top categories, ${featuredAdditives.length} featured INS profiles, ${sampleCategoryLookup.direct_count} sample 1.1.2 provisions.`,
);
