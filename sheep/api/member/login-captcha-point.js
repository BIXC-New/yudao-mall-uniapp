import CryptoJS from 'crypto-js';
import { sliderPoint } from './login-captcha-contract.mjs';

// 仅按 AJ 旧协议编码拼图坐标，不能用于密码或其他凭据。
export function encodeLoginCaptchaPoint(value, secretKey) {
  const point = sliderPoint(value);
  if (!point || !secretKey) {
    return point;
  }
  const key = CryptoJS.enc.Utf8.parse(secretKey);
  if (![16, 24, 32].includes(key.sigBytes)) {
    throw new Error('Invalid CAPTCHA key');
  }
  return CryptoJS.AES.encrypt(point, key, {
    mode: CryptoJS.mode.ECB,
    padding: CryptoJS.pad.Pkcs7,
  }).toString();
}
