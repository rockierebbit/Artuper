import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const path = await mkdtemp(join(tmpdir(), 'artuper-test-'));
const file = join(path, 'research.mjs');
await build({stdin:{contents:`export {parseResearch, mergeResearch} from './src/labelResearch'; export {findOutreach} from './src/outreachDirectory';`, resolveDir:process.cwd()}, bundle:true, platform:'node', format:'esm', outfile:file});
const {parseResearch, mergeResearch, findOutreach} = await import(pathToFileURL(file));
await rm(path, {recursive:true,force:true});

test('direct genre match is ranked above adjacent genres, independent of demo route', () => {
  const rows = findOutreach('Label','Hard Techno',false);
  assert(rows.some(row => row.entry.name === 'Hardtool Vision' && row.match === 3));
  assert(rows.some(row => row.match === 1));
  assert(rows.every((row,i) => !i || row.match <= rows[i-1].match));
});
test('hyphenated Beatport style and multiple genres work', () => {
  const rows = findOutreach('Label','Peak Time / Driving Techno / Neo Rave',false);
  assert(rows.some(row => row.entry.name === 'TAKEOFF' && row.match === 3));
  assert(rows.some(row => row.entry.name === 'Chlore' && row.match === 3));
});
test('submission filter excludes unverified routes', () => {
  assert(findOutreach('Label','Techno',true).every(row => row.entry.route !== 'research'));
});
test('private Markdown imports only the label section and deduplicates', () => {
  const text = '# Artist\n## Artyści\n| Artysta | Utwór |\n| DJ1 | Example |\n## Labele do wysyłek\n| Label | Powiązane utwory |\n|---|---|\n| My Label | Track A |\n| My Label | Track B |\n## Zakupione utwory\n| Other | Track |';
  const rows = parseResearch(text,'Hard Trance / Neo Rave');
  assert.equal(rows.length,1);
  assert.equal(rows[0].name,'My Label');
  assert.equal(rows[0].route,'research');
  assert.deepEqual(rows[0].relatedStyles,['Hard Trance','Neo Rave']);
  assert.equal(mergeResearch(rows,rows).length,1);
  const reopened = parseResearch(JSON.stringify(rows),'');
  assert.deepEqual(reopened[0].relatedStyles,rows[0].relatedStyles);
});
test('unsafe links are replaced and imported tags do not claim acoustic match', () => {
  const rows = parseResearch(JSON.stringify([{name:'Example Label',url:'javascript:alert(1)',styles:'Neo Rave',evidence:'Reference'}]),'');
  assert(rows[0].url.startsWith('https://www.google.com/'));
  assert(findOutreach('Label','Neo Rave',false,true,rows).some(r => r.entry.name === 'Example Label' && r.match === 1));
});
test('when the import overlaps a public label, retain public route plus the private reference', () => {
  const rows = parseResearch('Kraftek\tHard Trance\tMy reference','');
  const match = findOutreach('Label','Hard Trance',false,true,rows).filter(r => r.entry.name === 'Kraftek');
  assert.equal(match.length,1);
  assert.equal(match[0].entry.route,'submission');
  assert(match[0].entry.evidence.includes('My reference'));
});
