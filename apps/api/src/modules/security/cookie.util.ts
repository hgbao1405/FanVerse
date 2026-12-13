import type { Response } from 'express';
import { SessionSecrets } from './session.service';

export function setSessionCookie(
  response: Response,
  secrets: SessionSecrets,
  secure: boolean,
): void {
  const maxAge = Math.max(0, Math.floor((secrets.absoluteExpiresAt.getTime() - Date.now()) / 1000));
  const attributes = [
    `fv_session=${secrets.sessionToken}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) attributes.push('Secure');
  response.setHeader('Set-Cookie', attributes.join('; '));
}

export function clearSessionCookie(response: Response, secure: boolean): void {
  const attributes = [
    'fv_session=',
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  if (secure) attributes.push('Secure');
  response.setHeader('Set-Cookie', attributes.join('; '));
}

export function readSessionCookie(header: string | undefined): string | null {
  if (!header) return null;
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0 || item.slice(0, separator).trim() !== 'fv_session') continue;
    const value = item.slice(separator + 1).trim();
    return /^[A-Za-z0-9_-]{32,}$/.test(value) ? value : null;
  }
  return null;
}
