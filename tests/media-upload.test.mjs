import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('initial upload and retries both use authenticated multipart; declined retries stay failed', async () => {
  const source = readFileSync(
    new URL('../sheep/components/s-uploader/choose-and-upload-file.js', import.meta.url),
    'utf8',
  );
  const module = source.replace(
    /^import FileApi .*;$/m,
    'const FileApi = globalThis.mockMediaApi;',
  );
  const calls = [];
  globalThis.mockMediaApi = {
    uploadFile: async (file, dir) => {
      calls.push([file, dir]);
      return file === 'ok' ? { data: 'stored' } : false;
    },
  };
  try {
    const { uploadFilesFromPath, uploadCloudFiles } = await import(
      'data:text/javascript,' + encodeURIComponent(module)
    );
    assert.equal((await uploadFilesFromPath('ok', 'avatar'))[0].url, 'stored');
    const files = [
      { uuid: 1, path: 'denied' },
      { uuid: 2, path: 'ok', errMsg: 'request:fail' },
    ];
    const retry = await uploadCloudFiles.call({ files, directory: 'image' }, files);
    assert.equal(retry[0].errMsg, 'request:fail');
    assert.equal(retry[1].url, 'stored');
    assert.equal(retry[1].errMsg, '');
    assert.deepEqual(calls, [
      ['ok', 'avatar'],
      ['denied', 'image'],
      ['ok', 'image'],
    ]);
  } finally {
    delete globalThis.mockMediaApi;
  }
});
