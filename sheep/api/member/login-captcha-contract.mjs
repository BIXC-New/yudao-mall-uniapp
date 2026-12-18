export const SLIDER_TYPE = 'blockPuzzle';
export const SLIDER_WIDTH = 310;
export const SLIDER_PIECE_WIDTH = 47;
export const SLIDER_MAX = SLIDER_WIDTH - SLIDER_PIECE_WIDTH;
export const CAPTCHA_ERROR = 1002000004;

export const isLoginCaptchaRoute = (url) =>
  url === '/member/auth/login-captcha/get' || url === '/member/auth/login-captcha/check';

// 服务端使用 AJ 验证码原图坐标，而非设备像素。
export function sliderPoint(value) {
  if (!Number.isInteger(value) || value < 0 || value > SLIDER_MAX) {
    return null;
  }
  return JSON.stringify({ x: value, y: 5 });
}

// A missing endpoint, transport error or malformed response must never suppress verification.
export async function readLoginCaptchaRequired(fetchPolicy) {
  try {
    const response = await fetchPolicy();
    return !(response?.code === 0 && response.data === false);
  } catch {
    return true;
  }
}

export function ticketFromCaptcha(response) {
  const ticket = response?.repData?.captchaVerification;
  return response?.repCode === '0000' &&
    typeof ticket === 'string' &&
    ticket.trim() &&
    ticket.length <= 1024
    ? ticket
    : '';
}
