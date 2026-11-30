import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  stripAmendmentMarkers,
  parseInsList,
  parseNoteRefs,
  parseCategoryCode,
  normalizeDataset,
} from '../lib/normalize.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = path.join(rootDir, 'data', 'fssai');

describe('FSSAI normalization helpers', () => {
  it('strips FSSAI gazette amendment brackets while keeping inner text', () => {
    assert.equal(stripAmendmentMarkers('69[Vegetable oils, fats and bakery shortenings]'), 'Vegetable oils, fats and bakery shortenings');
    assert.equal(stripAmendmentMarkers('52[1.3.2.1 Non - dairy based beverage whitener]'), '1.3.2.1 Non - dairy based beverage whitener');
    assert.equal(stripAmendmentMarkers('75[Omitted]'), 'Omitted');
  });

  it('parses single, parenthesized, and comma-separated INS numbers', () => {
    assert.deepEqual(parseInsList('211'), ['211']);
    assert.deepEqual(parseInsList('69[322 (i), 322 (ii)]'), ['322(i)', '322(ii)']);
    assert.deepEqual(parseInsList('311, 313, 312'), ['311', '313', '312']);
    assert.deepEqual(parseInsList('160a(ii )'), ['160a(ii)']);
    assert.deepEqual(parseInsList('322(i), (ii)'), ['322(i)', '322(ii)']);
  });

  it('parses comma-separated note numbers and XS standard refs', () => {
    assert.deepEqual(parseNoteRefs('33, 227'), ['33', '227']);
    assert.deepEqual(parseNoteRefs('15 ,130, XS243'), ['15', '130', 'XS243']);
    assert.deepEqual(parseNoteRefs(''), []);
  });

  it('computes category level and parent code cleanly', () => {
    assert.deepEqual(parseCategoryCode('1.0'), { code: '1.0', level: 1, parent_code: null });
    assert.deepEqual(parseCategoryCode('1.1'), { code: '1.1', level: 2, parent_code: '1.0' });
    assert.deepEqual(parseCategoryCode('1.1.1'), { code: '1.1.1', level: 3, parent_code: '1.1' });
    assert.deepEqual(parseCategoryCode('1.1.1.2'), { code: '1.1.1.2', level: 4, parent_code: '1.1.1' });
  });

  it('normalizes raw extracted payload cleanly', () => {
    const out = normalizeDataset({
      categories_sec1: [
        { code: '1.0', name: 'Dairy products' },
        { code: '1.1', name: 'Milk and dairy-based drinks' },
      ],
      descriptions_sec2: { '1.0': 'Includes milk.', '1.1': 'Includes drinks.' },
      functional_classes: [{ sr_no: '1', name: 'Acidity regulator', definition: 'Controls pH', technological_purpose: 'Adjusting pH' }],
      groups: [{ group: 'PHOSPHATES', additive: 'Phosphoric acid', ins: '338' }],
      notes: [{ note_no: '33', text: 'As phosphorus.' }],
      gmp_additives: [{ ins: '260', additive: 'Acetic acid, glacial' }],
      annex_to_gmp: [{ sr_no: '1', cat_code: '1.1', cat_name: 'Milk' }],
      provisions: [
        {
          table: 1,
          cat_code: '1.1',
          cat_name: 'Milk and dairy-based drinks',
          additive: 'PHOSPHATES',
          ins: '',
          max_level: '1,500 mg/kg',
          note: '33',
        },
      ],
    });
    assert.equal(out.categories.length, 2);
    assert.equal(out.categories[1].gmp_excluded, true);
    assert.equal(out.provisions.length, 1);
    assert.equal(out.provisions[0].is_group, true);
    assert.deepEqual(out.provisions[0].ins_list, ['338']);
    assert.ok(out.additives.some((a) => a.ins === '338' && a.groups.includes('PHOSPHATES')));
    assert.ok(out.additives.some((a) => a.ins === '260' && a.gmp_table === true));
  });
});

describe('Ingested FSSAI dataset integrity (data/fssai)', () => {
  it('contains complete, cross-verified Appendix A JSON artifacts', () => {
    assert.ok(fs.existsSync(path.join(dataDir, 'meta.json')), 'meta.json must exist');
    const categories = JSON.parse(fs.readFileSync(path.join(dataDir, 'categories.json'), 'utf8'));
    const additives = JSON.parse(fs.readFileSync(path.join(dataDir, 'additives.json'), 'utf8'));
    const provisions = JSON.parse(fs.readFileSync(path.join(dataDir, 'provisions.json'), 'utf8'));
    const groups = JSON.parse(fs.readFileSync(path.join(dataDir, 'groups.json'), 'utf8'));
    const notes = JSON.parse(fs.readFileSync(path.join(dataDir, 'notes.json'), 'utf8'));
    const functionalClasses = JSON.parse(fs.readFileSync(path.join(dataDir, 'functional_classes.json'), 'utf8'));
    const gmp = JSON.parse(fs.readFileSync(path.join(dataDir, 'gmp.json'), 'utf8'));
    const meta = JSON.parse(fs.readFileSync(path.join(dataDir, 'meta.json'), 'utf8'));

    assert.ok(categories.length >= 250, `expected >=250 categories, got ${categories.length}`);
    assert.ok(additives.length >= 300, `expected >=300 unique INS additives, got ${additives.length}`);
    assert.ok(provisions.length >= 3200, `expected >=3200 provisions, got ${provisions.length}`);
    assert.equal(groups.length, 17, `expected 17 Annexure-1 groups, got ${groups.length}`);
    assert.ok(notes.length >= 320, `expected >=320 notes, got ${notes.length}`);
    assert.equal(functionalClasses.length, 27, `expected 27 functional classes, got ${functionalClasses.length}`);
    assert.ok(gmp.additives.length >= 175, `expected >=175 GMP additives, got ${gmp.additives.length}`);
    assert.equal(gmp.exclusions.length, 90, `expected 90 Annex-to-GMP exclusions (1-86 with 60A-60D), got ${gmp.exclusions.length}`);
    assert.equal(
      provisions.filter((p) => /Food Additive \(3\)/i.test(p.additive_name)).length,
      0,
      'no repeated header rows should leak into provisions',
    );
    assert.equal(
      provisions.filter((p) => /^(lactone|e \(TBHQ\)|COMPLEXES|OXIDES)$/i.test(p.additive_name)).length,
      0,
      'no wrapped fragment lines should remain unmerged',
    );

    // Spot checks against Appendix A(2).pdf
    const ins211 = additives.find((a) => a.ins === '211');
    assert.ok(ins211, 'INS 211 (Sodium benzoate) must exist');
    assert.ok(ins211.groups.includes('BENZOATES'), 'INS 211 must belong to BENZOATES group');

    const cat112 = categories.find((c) => c.code === '1.1.2');
    assert.ok(cat112, 'Category 1.1.2 must exist');
    const cat16 = categories.find((c) => c.code === '16.0');
    assert.ok(cat16, 'Category 16.0 must exist');

    assert.ok(meta.source.sha256, 'meta.source.sha256 must be recorded');
  });
});
