import { unprocessable } from './http.js';

export function text(value, field, { min = 1, max = 500, trim = true } = {}) {
  if (typeof value !== 'string') {
    throw unprocessable(`${field} 必须是字符串`, { field });
  }
  const clean = (trim ? value.trim() : value).replace(/\u0000/g, '');
  if (clean.length < min || clean.length > max) {
    throw unprocessable(`${field} 长度需在 ${min}–${max} 个字符之间`, { field });
  }
  return clean;
}

export function optionalText(value, field, options = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === '') return '';
  return text(value, field, { min: 0, ...options });
}

export function email(value) {
  const clean = text(value, '邮箱', { min: 3, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
    throw unprocessable('邮箱格式不正确', { field: 'email' });
  }
  return clean;
}

export function password(value) {
  if (typeof value !== 'string') {
    throw unprocessable('密码必须是字符串', { field: 'password' });
  }
  if (value.length < 8 || value.length > 128) {
    throw unprocessable('密码长度需在 8–128 位之间', { field: 'password' });
  }
  return value;
}

export function oneOf(value, field, allowed, fallback = undefined) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (!allowed.includes(value)) {
    throw unprocessable(`${field} 必须是 ${allowed.join(' / ')} 之一`, { field });
  }
  return value;
}

export function integer(value, field, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw unprocessable(`${field} 必须是 ${min}–${max} 之间的整数`, { field });
  }
  return number;
}

export function isoDate(value, field) {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw unprocessable(`${field} 必须是 ISO 8601 时间字符串`, { field });
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw unprocessable(`${field} 不是有效日期`, { field });
  }
  return date.toISOString();
}

export function tags(value, field = 'tags') {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw unprocessable(`${field} 必须是数组`, { field });
  }
  if (value.length > 8) {
    throw unprocessable(`${field} 最多 8 个`, { field });
  }
  return value.map((item, index) => text(item, `${field}[${index}]`, { min: 1, max: 24 }));
}

export function boolean(value, field) {
  if (typeof value !== 'boolean') {
    throw unprocessable(`${field} 必须是布尔值`, { field });
  }
  return value;
}

export function has(body, key) {
  return Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined;
}
