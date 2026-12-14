// Do not propagate raw response text, credentials, headers or request objects on failure.
export function credentialFailure(response) {
  const headers = response?.header ?? response?.headers ?? {};
  const key = Object.keys(headers).find((name) => name.toLowerCase() === 'x-request-id');
  const value = key && headers[key];
  const requestId = typeof value === 'string' && value.length === 36 &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value)
    ? value : undefined;
  const status = response?.data?.code ?? response?.statusCode;
  const code = Number.isInteger(status) && status !== 0 ? status : -1;
  return requestId ? { code, requestId } : { code };
}
