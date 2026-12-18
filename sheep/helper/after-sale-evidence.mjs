export const EVIDENCE_LIMIT = 9;
export const isEvidenceRef = (value) =>
  typeof value === 'string' && /^evidence:[a-f0-9]{32}$/.test(value);
export function evidenceContentPath(afterSaleId, ref) {
  if (!/^[1-9]\d*$/.test(String(afterSaleId)) || !isEvidenceRef(ref)) {
    return null;
  }
  return `/trade/after-sale/evidence/content?afterSaleId=${afterSaleId}&attachmentRef=${encodeURIComponent(
    ref,
  )}`;
}

export function uploadEvidence(uploadFile, { url, header, orderItemId, filePath }) {
  if (!/^[1-9]\d*$/.test(String(orderItemId)) || !filePath) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) =>
    uploadFile({
      url,
      header,
      name: 'file',
      filePath,
      formData: { orderItemId: String(orderItemId) },
      success(response) {
        try {
          const result =
            typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
          const ref = result?.data?.attachmentRef;
          resolve(
            response.statusCode === 200 && result?.code === 0 && isEvidenceRef(ref) ? ref : null,
          );
        } catch {
          resolve(null);
        }
      },
      fail: () => resolve(null),
    }),
  );
}
