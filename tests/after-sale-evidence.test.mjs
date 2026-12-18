import test from 'node:test';
import assert from 'node:assert/strict';
import { evidenceContentPath, uploadEvidence } from '../sheep/helper/after-sale-evidence.mjs';
const ref = 'evidence:' + '1'.repeat(32);
const fixture = {
  url: '/app-api/trade/after-sale/evidence/upload',
  header: { Authorization: 'Bearer test' },
  orderItemId: 5,
  filePath: 'blob:local-preview',
};
test('sends multipart file and order item id; only yields private reference', async () => {
  const result = await uploadEvidence((request) => {
    assert.equal(request.filePath, fixture.filePath);
    assert.equal(request.name, 'file');
    assert.deepEqual(request.formData, { orderItemId: '5' });
    request.success({
      statusCode: 200,
      data: JSON.stringify({ code: 0, data: { attachmentRef: ref } }),
    });
  }, fixture);
  assert.equal(result, ref);
});
test('rejects upload failures and arbitrary URLs', async () => {
  for (const response of [
    { statusCode: 200, data: '{bad' },
    { statusCode: 401, data: { code: 0, data: { attachmentRef: ref } } },
    { statusCode: 200, data: { code: 0, data: { attachmentRef: 'https://example.com/public' } } },
  ])
    assert.equal(await uploadEvidence((req) => req.success(response), fixture), null);
  assert.equal(await uploadEvidence((req) => req.fail(), fixture), null);
  assert.equal(await uploadEvidence(assert.fail, { ...fixture, orderItemId: '5&x=1' }), null);
});
test('download is confined to business path; will not load legacy/external URLs', () => {
  assert.equal(
    evidenceContentPath(5, ref),
    '/trade/after-sale/evidence/content?afterSaleId=5&attachmentRef=evidence%3A' + '1'.repeat(32),
  );
  assert.equal(evidenceContentPath(5, 'https://example.com/public'), null);
  assert.equal(evidenceContentPath('5&x=1', ref), null);
});
