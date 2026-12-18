import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapAddressPatch } from '../sheep/helper/address-map.mjs';

const province = (name, city, district, id) => ({
  name,
  children: [{ name: city, children: [{ name: district, id }] }],
});
const tree = [
  province('广东省', '深圳市', '南山区', 440305),
  province('北京市', '北京市', '海淀区', 110108),
];

test('matches full region including municipality, not a district name alone', () => {
  assert.deepEqual(
    mapAddressPatch(
      { address: '广东省深圳市南山区科技路 1 号', name: '写字楼', latitude: 1 },
      tree,
    ),
    { areaId: 440305, areaName: '广东省 深圳市 南山区', detailAddress: '科技路 1 号 写字楼' },
  );
  assert.equal(mapAddressPatch({ address: '中国 北京市 海淀区中关村' }, tree).areaId, 110108);
  assert.equal(mapAddressPatch({ address: '海淀区中关村' }, tree).areaId, undefined);
});

test('unmatched and ambiguous region retain detail for manual review', () => {
  const poi = { address: '广东省深圳市南山区科技路', name: '科技路' };
  assert.deepEqual(mapAddressPatch(poi, [...tree, province('广东省', '深圳市', '南山区', 123)]), {
    areaId: undefined,
    areaName: '',
    detailAddress: poi.address,
  });
  assert.equal(mapAddressPatch({ name: '科技馆' }, []).detailAddress, '科技馆');
  assert.equal(mapAddressPatch({}, tree), null);
});

test('mini-program explicitly declares map API; the form keeps only text from provider result', () => {
  const form = readFileSync(new URL('../pages/user/address/edit.vue', import.meta.url), 'utf8');
  const manifest = readFileSync(new URL('../manifest.json', import.meta.url), 'utf8');
  assert.match(manifest, /"requiredPrivateInfos":\s*\[[^\]]*"chooseLocation"/);
  assert.match(form, /@tap="onChooseMap"/);
  assert.match(form, /#ifdef MP-WEIXIN\s+const onChooseMap/);
  assert.match(form, /success: \(\{ name, address \}\) => resolve\(\{ name, address \}\)/);
});
