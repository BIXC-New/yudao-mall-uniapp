export const SLIDER_TYPE = 'blockPuzzle';
export const SLIDER_WIDTH = 310;
export const SLIDER_PIECE_WIDTH = 47;
export const SLIDER_MAX = SLIDER_WIDTH - SLIDER_PIECE_WIDTH;
export const CAPTCHA_ERROR = 1002000004;

export const isLoginCaptchaRoute = (url) =>
  url === '/member/auth/login-captcha/get' || url === '/member/auth/login-captcha/check';

// The service uses the AJ image-coordinate convention, not device pixels.
export function sliderPoint(value) {
  if (!Number.isInteger(value) || value < 0 || value > SLIDER_MAX) return null;
  return JSON.stringify({ x: value, y: 5 });
}

export function ticketFromCaptcha(response) {
  const ticket = response?.repData?.captchaVerification;
  return response?.repCode === '0000' && typeof ticket === 'string' && ticket.trim() && ticket.length <= 1024
    ? ticket : '';
}
