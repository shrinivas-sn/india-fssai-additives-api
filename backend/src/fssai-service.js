import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultDataDir = fileURLToPath(new URL('../../data/fssai', import.meta.url));

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function assertScalar(val, name) {
  if (Array.isArray(val)) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be a single value.`);
  }
  return typeof val === 'string' ? val.trim() : val;
}

function parseBoolParam(raw, name) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return null;
  const low = String(val).toLowerCase();
  if (low === 'true' || low === '1') return true;
  if (low === 'false' || low === '0') return false;
  throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be 'true' or 'false'.`);
}

function parseIntRange(raw, name, { min, max, fallback }) {
  const val = assertScalar(raw, name);
  if (val === undefined || val === '') return fallback;
  if (!/^-?\d+$/.test(String(val))) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be an integer between ${min} and ${max}.`);
  }
  const num = Number.parseInt(val, 10);
  if (num < min || num > max) {
    throw new ApiError(400, 'INVALID_PARAM', `Parameter '${name}' must be between ${min} and ${max}.`);
  }
  return num;
}

function normalizeInsParam(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^INS\s*/i, '');
  s = s.replace(/\s+/g, '');
  return s;
}

export class FssaiService {
  constructor(options = {}) {
    const dir = options.dataDir ?? defaultDataDir;
    this.meta = readJson(path.join(dir, 'meta.json'));
    this.categories = readJson(path.join(dir, 'categories.json'));
    this.additives = readJson(path.join(dir, 'additives.json'));
    this.provisions = readJson(path.join(dir, 'provisions.json'));
    this.groups = readJson(path.join(dir, 'groups.json'));
    this.notes = readJson(path.join(dir, 'notes.json'));
    this.functionalClasses = readJson(path.join(dir, 'functional_classes.json'));
    this.gmp = readJson(path.join(dir, 'gmp.json'));

    this.categoryMap = new Map(this.categories.map((c) => [c.code, c]));
    this.childrenMap = new Map();
    for (const c of this.categories) {
      if (!this.childrenMap.has(c.code)) this.childrenMap.set(c.code, []);
      if (c.parent_code) {
        if (!this.childrenMap.has(c.parent_code)) this.childrenMap.set(c.parent_code, []);
        this.childrenMap.get(c.parent_code).push(c);
      }
    }

    this.additiveMap = new Map();
    this.additiveLowerMap = new Map();
    for (const a of this.additives) {
      this.additiveMap.set(a.ins, a);
      this.additiveLowerMap.set(a.ins.toLowerCase(), a);
    }

    this.groupMap = new Map(this.groups.map((g) => [g.name.toUpperCase(), g]));
    this.noteMap = new Map(this.notes.map((n) => [n.note_no.toUpperCase(), n]));
    this.gmpAdditiveSet = new Set(this.gmp.additives.map((g) => g.ins));
    this.gmpExclusionMap = new Map(this.gmp.exclusions.map((e) => [e.category_code, e]));

    this.provisionsByCat = new Map();
    this.provisionsByIns = new Map();
    for (const p of this.provisions) {
      if (!this.provisionsByCat.has(p.category_code)) this.provisionsByCat.set(p.category_code, []);
      this.provisionsByCat.get(p.category_code).push(p);

      for (const ins of p.ins_list) {
        if (!this.provisionsByIns.has(ins)) this.provisionsByIns.set(ins, []);
        this.provisionsByIns.get(ins).push(p);
      }
    }
  }

  coverage() {
    return { ...this.meta.counts };
  }

  provenance() {
    return this.meta;
  }

  expandNotes(noteRefs) {
    const out = {};
    for (const ref of noteRefs || []) {
      const n = this.noteMap.get(String(ref).toUpperCase());
      if (n) out[n.note_no] = n.text;
    }
    return out;
  }

  queryAdditives(query = {}) {
    const q = assertScalar(query.q, 'q') || '';
    const ins = assertScalar(query.ins, 'ins') || '';
    const groupRaw = assertScalar(query.group, 'group') || '';
    const gmpFilter = parseBoolParam(query.gmp, 'gmp');
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 100, fallback: 50 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 10000, fallback: 0 });

    let groupUpper = null;
    if (groupRaw) {
      groupUpper = groupRaw.toUpperCase();
      if (!this.groupMap.has(groupUpper)) {
        const valid = [...this.groupMap.keys()].join(', ');
        throw new ApiError(404, 'UNKNOWN_GROUP', `Unknown Annexure-1 group '${groupRaw}'. Valid groups: ${valid}`);
      }
    }

    const qLow = q.toLowerCase();
    const insNorm = ins ? normalizeInsParam(ins).toLowerCase() : '';

    const matched = this.additives.filter((a) => {
      if (groupUpper && !a.groups.includes(groupUpper)) return false;
      if (gmpFilter !== null && a.gmp_table !== gmpFilter) return false;
      if (insNorm && !a.ins.toLowerCase().includes(insNorm)) return false;
      if (qLow) {
        const hay = `${a.ins} ${a.name} ${a.aliases.join(' ')} ${a.groups.join(' ')}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    return {
      items: matched.slice(offset, offset + limit),
      total_matched: matched.length,
      filters: {
        ...(q ? { q } : {}),
        ...(ins ? { ins } : {}),
        ...(groupUpper ? { group: groupUpper } : {}),
        ...(gmpFilter !== null ? { gmp: gmpFilter } : {}),
        limit,
        offset,
      },
    };
  }

  getAdditive(rawIns) {
    const norm = normalizeInsParam(rawIns);
    if (!norm) {
      throw new ApiError(400, 'MISSING_PARAM', 'INS number is required.');
    }
    const additive = this.additiveMap.get(norm) || this.additiveLowerMap.get(norm.toLowerCase());
    if (!additive) {
      throw new ApiError(404, 'NOT_FOUND', `Additive with INS '${rawIns}' was not found in FSSAI Appendix A.`);
    }

    const rawProvs = this.provisionsByIns.get(additive.ins) || [];
    const seenNotes = new Set();
    const provisions = rawProvs.map((p) => {
      for (const n of p.notes) seenNotes.add(n);
      return {
        table: p.table,
        category_code: p.category_code,
        category_name: p.category_name,
        max_level: p.max_level,
        via_group: p.is_group ? p.group_name : null,
        listed_name: p.additive_name,
        notes: p.notes,
      };
    });

    const groupMemberships = additive.groups.map((gName) => {
      const grp = this.groupMap.get(gName);
      return {
        group: gName,
        member_count: grp ? grp.members.length : 0,
      };
    });

    return {
      ...additive,
      group_memberships: groupMemberships,
      gmp_provision: additive.gmp_table
        ? 'Permitted at GMP in all food categories except the 90 entries listed in the Annex to GMP Table.'
        : null,
      total_provisions: provisions.length,
      provisions,
      notes_legend: this.expandNotes([...seenNotes]),
    };
  }

  getAncestors(code) {
    const ancestors = [];
    let cur = this.categoryMap.get(code);
    while (cur && cur.parent_code) {
      const parent = this.categoryMap.get(cur.parent_code);
      if (!parent) break;
      ancestors.unshift({ code: parent.code, name: parent.name, level: parent.level });
      cur = parent;
    }
    return ancestors;
  }

  queryCategories(query = {}) {
    const q = assertScalar(query.q, 'q') || '';
    const parent = assertScalar(query.parent, 'parent') || '';
    const levelRaw = assertScalar(query.level, 'level');
    const gmpExcluded = parseBoolParam(query.gmp_excluded, 'gmp_excluded');
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 300, fallback: 100 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 5000, fallback: 0 });

    let level = null;
    if (levelRaw !== undefined && levelRaw !== '') {
      if (!['1', '2', '3', '4'].includes(String(levelRaw))) {
        throw new ApiError(400, 'INVALID_PARAM', "Parameter 'level' must be 1, 2, 3, or 4.");
      }
      level = Number.parseInt(levelRaw, 10);
    }

    if (parent && !this.categoryMap.has(parent)) {
      const topLevel = this.categories.filter((c) => c.level === 1).map((c) => c.code).join(', ');
      throw new ApiError(404, 'UNKNOWN_PARENT', `Unknown parent category '${parent}'. Top-level categories: ${topLevel}`);
    }

    const qLow = q.toLowerCase();
    const matched = this.categories.filter((c) => {
      if (level !== null && c.level !== level) return false;
      if (parent && c.parent_code !== parent) return false;
      if (gmpExcluded !== null && c.gmp_excluded !== gmpExcluded) return false;
      if (qLow) {
        const hay = `${c.code} ${c.name} ${c.description || ''}`.toLowerCase();
        if (!hay.includes(qLow)) return false;
      }
      return true;
    });

    return {
      items: matched.slice(offset, offset + limit),
      total_matched: matched.length,
      filters: {
        ...(q ? { q } : {}),
        ...(parent ? { parent } : {}),
        ...(level !== null ? { level } : {}),
        ...(gmpExcluded !== null ? { gmp_excluded: gmpExcluded } : {}),
        limit,
        offset,
      },
    };
  }

  getCategory(codeRaw) {
    const code = String(codeRaw || '').trim();
    const cat = this.categoryMap.get(code);
    if (!cat) {
      throw new ApiError(404, 'NOT_FOUND', `Food category '${codeRaw}' was not found in FSSAI Appendix A.`);
    }
    const ancestors = this.getAncestors(code);
    const children = (this.childrenMap.get(code) || []).map((c) => ({
      code: c.code,
      name: c.name,
      level: c.level,
      gmp_excluded: c.gmp_excluded,
    }));
    const directProvs = this.provisionsByCat.get(code) || [];
    const excludedAncestor = [cat, ...ancestors].find((node) => this.gmpExclusionMap.has(node.code));

    return {
      ...cat,
      ancestors,
      children,
      excluded_by_annex_to_gmp: Boolean(excludedAncestor),
      gmp_exclusion_entry: excludedAncestor ? this.gmpExclusionMap.get(excludedAncestor.code) : null,
      direct_provision_count: directProvs.length,
    };
  }

  getCategoryAdditives(codeRaw, query = {}) {
    const code = String(codeRaw || '').trim();
    const cat = this.categoryMap.get(code);
    if (!cat) {
      throw new ApiError(404, 'NOT_FOUND', `Food category '${codeRaw}' was not found in FSSAI Appendix A.`);
    }

    const includeInherited = parseBoolParam(query.include_inherited, 'include_inherited');
    const wantInherited = includeInherited === null ? true : includeInherited;
    const q = (assertScalar(query.q, 'q') || '').toLowerCase();
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 300, fallback: 200 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 5000, fallback: 0 });

    const ancestors = this.getAncestors(code);
    const excludedAncestor = [cat, ...ancestors].find((node) => this.gmpExclusionMap.has(node.code));

    const directRaw = this.provisionsByCat.get(code) || [];
    const noAdditivesPermitted = directRaw.some((p) => p.no_additives_permitted);
    const specialStandardReference = directRaw.find((p) => p.special_standard_reference)?.additive_name || null;

    const formatProvision = (p, inheritedFrom = null) => ({
      id: p.id,
      additive_name: p.additive_name,
      ins: p.ins,
      ins_list: p.ins_list,
      is_group: p.is_group,
      group_name: p.group_name,
      ...(p.is_group && p.group_name ? { group_members: this.groupMap.get(p.group_name)?.members || [] } : {}),
      max_level: p.max_level,
      notes: p.notes,
      no_additives_permitted: p.no_additives_permitted,
      special_standard_reference: p.special_standard_reference,
      ...(inheritedFrom ? { inherited_from: inheritedFrom } : {}),
    });

    const matchesQuery = (p) => {
      if (!q) return true;
      const hay = `${p.additive_name} ${p.ins || ''} ${p.ins_list.join(' ')} ${p.group_name || ''}`.toLowerCase();
      return hay.includes(q);
    };

    const directFiltered = directRaw.filter(matchesQuery).map((p) => formatProvision(p));
    const directSlice = directFiltered.slice(offset, offset + limit);

    const inheritedAll = [];
    if (wantInherited && !noAdditivesPermitted && !specialStandardReference) {
      for (const anc of ancestors) {
        const ancProvs = this.provisionsByCat.get(anc.code) || [];
        for (const p of ancProvs) {
          if (p.no_additives_permitted || p.special_standard_reference) continue;
          if (!matchesQuery(p)) continue;
          inheritedAll.push(formatProvision(p, anc.code));
        }
      }
    }

    const noteRefs = new Set();
    for (const p of [...directSlice, ...inheritedAll]) {
      for (const n of p.notes) noteRefs.add(n);
    }

    const gmpApplies = !excludedAncestor && !noAdditivesPermitted && !specialStandardReference;

    return {
      category: {
        code: cat.code,
        name: cat.name,
        level: cat.level,
        table_number: cat.table_number,
        description: cat.description,
      },
      no_additives_permitted: noAdditivesPermitted,
      special_standard_reference: Boolean(specialStandardReference),
      special_standard_notice: specialStandardReference,
      gmp_table_applies: gmpApplies,
      excluded_by_annex_to_gmp: Boolean(excludedAncestor),
      gmp_exclusion_entry: excludedAncestor ? this.gmpExclusionMap.get(excludedAncestor.code) : null,
      gmp_additives_count: gmpApplies ? this.gmp.additives.length : 0,
      direct_count: directFiltered.length,
      direct_provisions: directSlice,
      inherited_count: inheritedAll.length,
      inherited_provisions: inheritedAll,
      notes_legend: this.expandNotes([...noteRefs]),
    };
  }

  queryNotesOrGroups(query = {}) {
    const type = assertScalar(query.type, 'type') || 'notes';
    if (type !== 'notes' && type !== 'groups') {
      throw new ApiError(404, 'INVALID_TYPE', `Unknown type '${type}'. Valid values: notes, groups.`);
    }

    const q = (assertScalar(query.q, 'q') || '').toLowerCase();
    const noteParam = assertScalar(query.note, 'note') || '';
    const limit = parseIntRange(query.limit, 'limit', { min: 1, max: 200, fallback: 50 });
    const offset = parseIntRange(query.offset, 'offset', { min: 0, max: 5000, fallback: 0 });

    if (type === 'groups') {
      const matched = this.groups.filter((g) => {
        if (!q) return true;
        const hay = `${g.name} ${g.members.map((m) => `${m.ins} ${m.name}`).join(' ')}`.toLowerCase();
        return hay.includes(q);
      });
      return {
        type: 'groups',
        items: matched.slice(offset, offset + limit),
        total_matched: matched.length,
        filters: { type, ...(q ? { q } : {}), limit, offset },
      };
    }

    const noteUpper = noteParam.toUpperCase();
    const matched = this.notes.filter((n) => {
      if (noteUpper && n.note_no.toUpperCase() !== noteUpper) return false;
      if (q) {
        const hay = `${n.note_no} ${n.text}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (noteUpper && matched.length === 0) {
      throw new ApiError(404, 'NOT_FOUND', `Note '${noteParam}' was not found in FSSAI Appendix A Notes.`);
    }

    return {
      type: 'notes',
      items: matched.slice(offset, offset + limit),
      total_matched: matched.length,
      filters: { type, ...(noteParam ? { note: noteUpper } : {}), ...(q ? { q } : {}), limit, offset },
    };
  }

  listFunctionalClasses() {
    return this.functionalClasses;
  }
}
