/**
 * Normalization and cross-linking utilities for FSSAI Appendix A data.
 */

export function stripAmendmentMarkers(text) {
  if (!text) return '';
  let out = String(text).replace(/\s+/g, ' ').trim();
  // Strip FSSAI gazette amendment prefixes like "69[...]" or "52[..." and trailing "]"
  out = out.replace(/(?:^|\s)\d+\[/g, (m) => (m.startsWith(' ') ? ' ' : ''));
  // Remove unmatched closing brackets left by amendment wrappers (keep balanced parens)
  const openCount = (out.match(/\[/g) || []).length;
  const closeCount = (out.match(/\]/g) || []).length;
  if (closeCount > openCount) {
    let extra = closeCount - openCount;
    out = out.replace(/\]/g, (ch) => {
      if (extra > 0) {
        extra -= 1;
        return '';
      }
      return ch;
    });
  }
  return out.replace(/\s+/g, ' ').trim();
}

export function normalizeSingleIns(token) {
  let s = stripAmendmentMarkers(token);
  // Collapse whitespace before/inside parentheses like "322 (i)" -> "322(i)", "160a(ii )" -> "160a(ii)"
  s = s.replace(/\(\s*/g, '(').replace(/\s*\)/g, ')').replace(/\s+\(/g, '(');
  s = s.replace(/\s+/g, '');
  return s;
}

export function parseInsList(raw) {
  const cleaned = stripAmendmentMarkers(raw);
  if (!cleaned) return [];
  const parts = cleaned.split(/[,;/]+/).map((p) => p.trim()).filter(Boolean);
  const out = [];
  let lastBase = '';
  for (const part of parts) {
    // Handle shorthand like "322(i), (ii)" -> "322(i)", "322(ii)"
    const shorthand = part.match(/^\(\s*([ivx]+|[a-z])\s*\)$/i);
    if (shorthand && lastBase) {
      out.push(`${lastBase}(${shorthand[1]})`);
      continue;
    }
    const norm = normalizeSingleIns(part);
    if (!norm) continue;
    // Skip prose tokens accidentally present in INS column (e.g. "Note FS01")
    if (!/^\d+[a-z0-9()]*$/i.test(norm)) continue;
    const baseMatch = norm.match(/^(\d+[a-z]*)/i);
    if (baseMatch) lastBase = baseMatch[1];
    if (!out.includes(norm)) out.push(norm);
  }
  return out;
}

export function parseNoteRefs(raw) {
  const cleaned = stripAmendmentMarkers(raw);
  if (!cleaned) return [];
  const tokens = cleaned.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const out = [];
  for (const t of tokens) {
    if (/^(?:XS|XT)\d+[A-Z]*$/i.test(t) || /^\d+[A-Z]*$/i.test(t) || /^FS\d+$/i.test(t)) {
      const up = t.toUpperCase();
      if (!out.includes(up)) out.push(up);
    }
  }
  return out;
}

export function parseCategoryCode(rawCode) {
  const code = stripAmendmentMarkers(rawCode).replace(/\s+/g, '');
  const parts = code.split('.').filter(Boolean);
  if (parts.length === 2 && parts[1] === '0') {
    return { code, level: 1, parent_code: null };
  }
  if (parts.length === 2) {
    return { code, level: 2, parent_code: `${parts[0]}.0` };
  }
  return {
    code,
    level: parts.length,
    parent_code: parts.slice(0, -1).join('.'),
  };
}

const GROUP_WRAP_FIXES = [
  [/\bCAROTENOID\s+S\b/gi, 'CAROTENOIDS'],
  [/\bPOLYSORBAT\s+ES\b/gi, 'POLYSORBATES'],
  [/\bTHIODIPROPIONAT\s+ES\b/gi, 'THIODIPROPIONATES'],
  [/\bHYDROXYBEN\s*ZOAT\s*ES\b/gi, 'HYDROXYBENZOATES'],
  [/\bCHLOROPHYL\s+LS\b/gi, 'CHLOROPHYLLS'],
  [/\bCHLOROPHYL\s+LIN(S?)\b/gi, 'CHLOROPHYLLIN$1'],
  [/\bPHOSPHATE\s+S\b/gi, 'PHOSPHATES'],
  [/\bBENZOATE\s+S\b/gi, 'BENZOATES'],
  [/\bSORBATE\s+S\b/gi, 'SORBATES'],
  [/\bSULFITE\s+S\b/gi, 'SULFITES'],
  [/\bSACCHARIN\s+S\b/gi, 'SACCHARINS'],
  [/\bTOCOPHEROL\s+S\b/gi, 'TOCOPHEROLS'],
  [/\bNITRITE\s+S\b/gi, 'NITRITES'],
];

function cleanAdditiveName(raw) {
  let s = stripAmendmentMarkers(raw);
  // Rejoin hyphenated PDF line wraps and mid-word column wraps
  s = s.replace(/\s+-\s+/g, ' - ').replace(/\s+,/g, ',').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
  for (const [pat, rep] of GROUP_WRAP_FIXES) {
    s = s.replace(pat, rep);
  }
  return s.replace(/\s+/g, ' ').trim();
}

function cleanGroupKey(name) {
  let s = cleanAdditiveName(name).toUpperCase().replace(/\s+/g, ' ');
  if (s === 'CAROTENOID') s = 'CAROTENOIDS';
  if (s === 'CHLOROPHYLLS AND CHLOROPHYLLINS,') s = 'CHLOROPHYLLS AND CHLOROPHYLLINS, COPPER COMPLEXES';
  return s;
}

function compactGroupLetters(name) {
  let s = cleanAdditiveName(name)
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .replace(/SULPHITES?/g, 'SULFITES')
    .replace(/PHOSPAHTES?/g, 'PHOSPHATES')
    .replace(/ACSCORBYL/g, 'ASCORBYL')
    .replace(/CHLOROPYLL/g, 'CHLOROPHYLL')
    .replace(/CHLOROPHYL+INS?/g, 'CHLOROPHYLLINS')
    .replace(/COPPERCOMPLEX(?:ES)?/g, 'COPPERCOMPLEXES')
    .replace(/HYDROXYBENZOATES?/g, 'HYDROXYBENZOATES');
  if (s === 'ASCORBYL') s = 'ASCORBYLESTERS';
  if (s === 'STEAROYL') s = 'STEAROYLLACTYLATES';
  if (s === 'CHLOROPHYLLSANDCHLOROPHYLLINSCOPPER') s = 'CHLOROPHYLLSANDCHLOROPHYLLINSCOPPERCOMPLEXES';
  return s;
}

function findMatchingGroup(additiveRaw, groupMap, compactGroupMap) {
  const direct = groupMap.get(cleanGroupKey(additiveRaw));
  if (direct) return direct;
  const compact = compactGroupLetters(additiveRaw);
  if (!compact || compact.length < 6) return null;
  if (compactGroupMap.has(compact)) return compactGroupMap.get(compact);
  // Handle singular/trailing-s variations like HYDROXYBENZOATEPARA vs HYDROXYBENZOATESPARA
  for (const [k, grp] of compactGroupMap.entries()) {
    if (k.startsWith(compact) || compact.startsWith(k)) {
      if (Math.abs(k.length - compact.length) <= 4) return grp;
    }
  }
  return null;
}

export function normalizeDataset(raw) {
  const descriptions = new Map();
  for (const [code, desc] of Object.entries(raw.descriptions_sec2 || {})) {
    const cleanCode = stripAmendmentMarkers(code).replace(/\s+/g, '');
    descriptions.set(cleanCode, stripAmendmentMarkers(desc));
  }

  // Annex-to-GMP excluded categories
  const gmpExcludedCodes = new Set();
  const exclusions = (raw.annex_to_gmp || []).map((row) => {
    const catCode = stripAmendmentMarkers(row.cat_code).replace(/\s+/g, '');
    if (catCode) gmpExcludedCodes.add(catCode);
    const srRaw = stripAmendmentMarkers(String(row.sr_no || '')).replace(/\.$/, '').trim();
    return {
      sr_no: srRaw || null,
      category_code: catCode,
      category_name: cleanAdditiveName(row.cat_name),
    };
  });

  // Build categories map from Section I + any additional codes seen in Section II or Tables
  const catMap = new Map();
  for (const item of raw.categories_sec1 || []) {
    const parsed = parseCategoryCode(item.code);
    if (!/^\d+(\.\d+)+$/.test(parsed.code)) continue;
    catMap.set(parsed.code, {
      code: parsed.code,
      name: cleanAdditiveName(item.name),
      level: parsed.level,
      parent_code: parsed.parent_code,
      description: descriptions.get(parsed.code) || null,
      gmp_excluded: gmpExcludedCodes.has(parsed.code),
      table_number: Number.parseInt(parsed.code.split('.')[0], 10),
    });
  }
  for (const [code, desc] of descriptions.entries()) {
    if (!catMap.has(code) && /^\d+(\.\d+)+$/.test(code)) {
      const parsed = parseCategoryCode(code);
      catMap.set(code, {
        code: parsed.code,
        name: cleanAdditiveName(raw.sec2_names?.[code] || `Category ${parsed.code}`),
        level: parsed.level,
        parent_code: parsed.parent_code,
        description: desc,
        gmp_excluded: gmpExcludedCodes.has(parsed.code),
        table_number: Number.parseInt(parsed.code.split('.')[0], 10),
      });
    }
  }

  // Propagate GMP exclusion? Only mark exact Annex-to-GMP entries cleanly as listed,
  // and record if an ancestor is excluded separately at query time if needed.
  const categories = [...catMap.values()].sort((a, b) => {
    const pa = a.code.split('.').map(Number);
    const pb = b.code.split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const da = pa[i] ?? -1;
      const db = pb[i] ?? -1;
      if (da !== db) return da - db;
    }
    return 0;
  });

  // Annexure-1 groups
  const groupMap = new Map();
  const insToGroups = new Map();
  for (const g of raw.groups || []) {
    const groupName = cleanGroupKey(g.group);
    if (!groupName) continue;
    const memberInsList = parseInsList(g.ins);
    const memberName = cleanAdditiveName(g.additive);
    if (!groupMap.has(groupName)) {
      groupMap.set(groupName, { name: groupName, members: [] });
    }
    const entry = groupMap.get(groupName);
    for (const ins of memberInsList) {
      entry.members.push({ ins, name: memberName });
      if (!insToGroups.has(ins)) insToGroups.set(ins, new Set());
      insToGroups.get(ins).add(groupName);
    }
  }
  const groups = [...groupMap.values()];
  const compactGroupMap = new Map(groups.map((g) => [compactGroupLetters(g.name), g]));

  // Notes
  const notes = (raw.notes || [])
    .map((n) => ({
      note_no: stripAmendmentMarkers(n.note_no).replace(/\s+/g, '').toUpperCase(),
      text: cleanAdditiveName(n.text),
    }))
    .filter((n) => n.note_no && n.text);

  // Functional classes (Section III)
  const functional_classes = (raw.functional_classes || []).map((fc) => ({
    sr_no: Number.parseInt(String(fc.sr_no).replace(/\D+/g, ''), 10) || null,
    name: cleanAdditiveName(fc.name),
    definition: cleanAdditiveName(fc.definition),
    technological_purpose: cleanAdditiveName(fc.technological_purpose),
  }));

  // GMP table additives
  const gmpInsSet = new Set();
  const gmp_additives = [];
  for (const row of raw.gmp_additives || []) {
    const insList = parseInsList(row.ins);
    const name = cleanAdditiveName(row.additive);
    for (const ins of insList) {
      gmpInsSet.add(ins);
      gmp_additives.push({ ins, name });
    }
  }

  // Provisions (Tables 1-15)
  const provisions = [];
  const additiveMap = new Map();

  const ensureAdditive = (ins, name, fromGmp = false) => {
    if (!additiveMap.has(ins)) {
      additiveMap.set(ins, {
        ins,
        name: name || `INS ${ins}`,
        aliases: new Set(name ? [name] : []),
        groups: [...(insToGroups.get(ins) || [])],
        gmp_table: gmpInsSet.has(ins) || fromGmp,
        provision_count: 0,
      });
    } else if (name) {
      additiveMap.get(ins).aliases.add(name);
    }
  };

  for (const g of groups) {
    for (const m of g.members) {
      ensureAdditive(m.ins, m.name);
    }
  }
  for (const ga of gmp_additives) {
    ensureAdditive(ga.ins, ga.name, true);
  }

  for (const row of raw.provisions || []) {
    const catCode = stripAmendmentMarkers(row.cat_code).replace(/\s+/g, '');
    if (!/^\d+(\.\d+)+$/.test(catCode)) continue;

    const additiveRaw = cleanAdditiveName(row.additive);
    if (!additiveRaw || /^(omitted|omit|\*{3,}|.*no additives omitted.*)$/i.test(additiveRaw)) continue;

    const isNoAdditives = /^no additives\b|no additives permitted|added colour,?\s*not permitted/i.test(additiveRaw);
    const isSpecialRef = row.table === 13 && /Food additive provisions for the products/i.test(additiveRaw);
    const insList = parseInsList(row.ins);
    const matchedGroup = !insList.length ? findMatchingGroup(additiveRaw, groupMap, compactGroupMap) : null;
    const noteRefs = parseNoteRefs(row.note);
    const maxLevel = cleanAdditiveName(row.max_level);

    // Page-break wrapped additive name fragment (e.g. "Glucono delta" + "lactone", "Brilliant Blue" + "FCF")
    if (
      !insList.length &&
      !matchedGroup &&
      !maxLevel &&
      !noteRefs.length &&
      !isNoAdditives &&
      !isSpecialRef &&
      provisions.length > 0 &&
      provisions[provisions.length - 1].category_code === catCode &&
      !provisions[provisions.length - 1].no_additives_permitted
    ) {
      const prev = provisions[provisions.length - 1];
      prev.additive_name = `${prev.additive_name} ${additiveRaw}`.replace(/\s+/g, ' ').trim();
      continue;
    }

    const effectiveInsList = matchedGroup ? matchedGroup.members.map((m) => m.ins) : insList;

    const prov = {
      id: provisions.length + 1,
      table: row.table,
      category_code: catCode,
      category_name: catMap.get(catCode)?.name || cleanAdditiveName(row.cat_name),
      additive_name: matchedGroup ? matchedGroup.name : additiveRaw,
      ins: insList.length === 1 ? insList[0] : insList.length > 1 ? insList.join(', ') : null,
      ins_list: effectiveInsList,
      is_group: Boolean(matchedGroup),
      group_name: matchedGroup ? matchedGroup.name : null,
      no_additives_permitted: isNoAdditives,
      special_standard_reference: isSpecialRef,
      max_level: maxLevel || (isNoAdditives ? 'Not permitted' : null),
      notes: noteRefs,
      page: row.page || null,
    };
    provisions.push(prov);

    if (matchedGroup) {
      for (const m of matchedGroup.members) {
        ensureAdditive(m.ins, m.name);
        additiveMap.get(m.ins).provision_count += 1;
      }
    } else {
      for (const ins of effectiveInsList) {
        ensureAdditive(ins, additiveRaw);
        additiveMap.get(ins).provision_count += 1;
      }
    }
  }

  const additives = [...additiveMap.values()]
    .map((a) => ({
      ins: a.ins,
      name: a.name,
      aliases: [...a.aliases].filter((al) => al !== a.name),
      groups: a.groups.sort(),
      gmp_table: a.gmp_table,
      provision_count: a.provision_count,
    }))
    .sort((a, b) => {
      const na = Number.parseInt(a.ins, 10) || 0;
      const nb = Number.parseInt(b.ins, 10) || 0;
      return na !== nb ? na - nb : a.ins.localeCompare(b.ins);
    });

  return {
    categories,
    additives,
    provisions,
    groups,
    notes,
    functional_classes,
    gmp: {
      additives: gmp_additives,
      exclusions,
    },
  };
}
