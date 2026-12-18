import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggestionQuery, visibleSuggestions } from '../sheep/helper/address-suggestions.mjs';

test('requires selected district and a short, explicit POI query; refuses phone-like input', () => {
  assert.deepEqual(suggestionQuery(440305, ' 科技园 '), { areaId: 440305, keyword: '科技园' });
  for (const keyword of ['', '科', '社区 138-0013-8000', '社区'.repeat(13)]) {
    assert.equal(suggestionQuery(440305, keyword), null);
  }
  assert.equal(suggestionQuery(undefined, '科技园'), null);
});

test('offers at most five text-only provider candidates', () => {
  const result = { name: '科技园', address: '科技路', latitude: 2 };
  assert.deepEqual(
    visibleSuggestions([{}, ...Array(8).fill(result)]),
    Array(5).fill({ name: '科技园', address: '科技路' }),
  );
});

test('inline query is explicitly enabled and only writes chosen details', () => {
  const form = readFileSync(new URL('../pages/user/address/edit.vue', import.meta.url), 'utf8');
  assert.match(form, /res\?\.code === 0 && res.data === true/);
  assert.match(form, /suggestionQuery\(state.model.areaId, value\)/);
  assert.match(form, /disposed \|\| version !== searchVersion/);
  assert.match(form, /const selectPoi[\s\S]*?state\.model\.detailAddress =[^\n]+\n\s+resetPoi\(\)/);
});
