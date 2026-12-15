import CryptoJS from 'crypto-js/core.js';
import 'crypto-js/aes.js';
import 'crypto-js/mode-ecb.js';
import 'crypto-js/enc-base64.js';
import { sliderPoint } from './login-captcha-contract.mjs';

// Legacy AJ protocol for puzzle coordinates only, never used for passwords or other credentials.
export function encodeLoginCaptchaPoint(value, secretKey) {
  const point = sliderPoint(value);
  if (!point || !secretKey) return point;
  const key = CryptoJS.enc.Utf8.parse(secretKey);
  if (![16, 24, 32].includes(key.sigBytes)) throw new Error('Invalid CAPTCHA key');
  return CryptoJS.AES.encrypt(point, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  }).toString();
}
