import snapshot from '../generated/snapshot.json' with { type: 'json' };

const counts = snapshot.meta.counts;

export const GUIDES = [
  {
    id: 'ins-numbering-and-annexure-1-groups',
    title: 'INS Numbering and Annexure-1 Additive Groups in FSSAI Appendix A',
    seoTitle: 'INS Numbering & Annexure-1 Groups — FSSAI Additives API',
    summary: `How FSSAI Appendix A maps ${counts.additives} unique INS codes, ${counts.groups} Annexure-1 additive groups, and multi-salt entries across ${counts.provisions.toLocaleString('en-IN')} category provisions.`,
    readTime: '5 min read',
    category: 'Label Compliance',
    date: '2026-11-30',
    keywords: ['FSSAI INS number', 'Annexure-1 groups', 'food additive API India'],
    sections: [
      {
        heading: 'Direct INS Rows vs. Annexure-1 Group Provisions',
        content: `Tables 1 to 15 in FSSAI Appendix A (Version 2, 04.11.2024) contain ${counts.provisions.toLocaleString('en-IN')} category-level rows. Individual additives carry explicit INS numbers such as 211 (Sodium benzoate), 950 (Acesulfame potassium), or 322(i) (Lecithins). All-caps group entries such as PHOSPHATES, BENZOATES, SULFITES, and CAROTENOIDS omit an INS cell in the main table because their member INS numbers live in Annexure-1 (${counts.groups} groups covering 80 member entries).`,
      },
      {
        heading: 'Resolving Group-Inherited Limits via API',
        content:
          'When you query an individual INS code, /v1/additives/:ins returns both direct table rows and every category permission inherited through its Annexure-1 group (labeled via_group), along with expanded regulatory Notes.',
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/additives/211"',
      },
      {
        heading: 'Searching Additives and Filtering by Group',
        content:
          'Use /v1/additives with ?q= for substring matching across names, aliases, and INS codes, or filter by an exact Annexure-1 group such as BENZOATES, PHOSPHATES, or SORBATES.',
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/additives?group=BENZOATES"',
      },
    ],
  },
  {
    id: 'food-category-hierarchy-and-gmp-exclusions',
    title: 'Food Category Hierarchy (1.0–16.0) and Annex-to-GMP Exclusions',
    seoTitle: 'FSSAI Food Category List (1.0 to 16.0) Explained',
    summary: `Lists FSSAI’s ${counts.categories} food categories (1.0 to 16.0), parent inheritance rules, ${counts.gmp_additives} GMP Table additives, and ${counts.gmp_exclusions} Annex-to-GMP exclusions.`,
    readTime: '5 min read',
    category: 'Regulatory Model',
    date: '2026-11-30',
    keywords: ['FSSAI food category system', 'Annex to GMP', 'Indian packaged food compliance'],
    sections: [
      {
        heading: 'Hierarchical Category Inheritance',
        content: `Section I defines ${counts.categories} hierarchical food categories spanning 1.0 (Dairy products) through 16.0 (Prepared foods), backed by Section II product descriptions. Under Section I Principle (a), an additive permitted in a parent category applies to its subcategories unless restricted by a specific entry such as "No additives permitted" (for example, category 1.1.1 Milk and buttermilk plain).`,
      },
      {
        heading: 'Inspecting Direct and Inherited Category Permissions',
        content:
          'Querying /v1/categories/:code/additives separates direct_provisions from inherited_provisions (each tagged with inherited_from) and reports whether the category or an ancestor appears in the 90-row Annex to GMP exclusion list.',
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/categories/1.1.2/additives"',
      },
      {
        heading: 'Filtering GMP Table Additives and Excluded Categories',
        content: `FSSAI permits ${counts.gmp_additives} additives under Good Manufacturing Practice (GMP) across food categories unless excluded by the Annex to GMP table. Query ?gmp=true on /v1/additives or ?gmp_excluded=true on /v1/categories to inspect those sets separately.`,
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/categories?gmp_excluded=true&limit=20"',
      },
    ],
  },
  {
    id: 'statutory-notes-functional-classes-and-boundaries',
    title: 'Statutory Notes, Section III Functional Classes, and Data Boundaries',
    seoTitle: 'Statutory Notes & Data Boundaries — FSSAI Additives API',
    summary: `Working accurately with FSSAI’s ${counts.notes} regulatory Notes, ${counts.functional_classes} Section III functional classes, and Appendix A’s Table 13 cross-references.`,
    readTime: '4 min read',
    category: 'Accuracy & Scope',
    date: '2026-11-30',
    keywords: ['FSSAI notes', 'functional classes', 'food safety compliance API'],
    sections: [
      {
        heading: 'Never Separate a Limit from Its Statutory Note',
        content: `Numerical maximum levels (mg/kg or g/kg) in Tables 1 to 15 often depend on Note numbers in Column 6 — such as Note 52 (colour limits), Note 33 (phosphates expressed as phosphorus), or Codex XS exclusions (XS97, XS243). The /v1/notes endpoint indexes all ${counts.notes} official Notes so label-compliance tools can display exact statutory conditions.`,
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/notes?note=52"',
      },
      {
        heading: 'Section III Functional Classes vs. Per-INS Tags',
        content: `Appendix A Section III defines ${counts.functional_classes} official functional classes with definitions and technological purposes (available at /v1/functional-classes). Tables 1 to 15 do not assign functional-class tags per INS row, so this API exposes Section III directly without fabricating unverified per-INS functional tags.`,
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/functional-classes"',
      },
      {
        heading: 'Category 13.0 and Unnumbered Oenological Aids',
        content:
          'Table 13 (Foodstuffs intended for particular nutritional uses) defers to product-specific standards and Nutraceuticals Regulations, 2016 rather than listing numerical limits. Similarly, certain wine-processing aids in Table 14 appear without INS codes in FSSAI’s source PDF and are preserved verbatim.',
        code: 'curl "https://india-fssai-additives-api.vercel.app/v1/categories/13.0/additives"',
      },
    ],
  },
];
