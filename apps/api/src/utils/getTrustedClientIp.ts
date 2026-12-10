import { isIP } from 'node:net';
import type { Request } from 'express';
import { ERROR_MESSAGES } from '@/constants';
import { throwCustomError } from './customError';

export const getTrustedClientIp = (req: Request): string => {
  const { isKoyeb, cloudflarePeers } = req.app.locals;
  // Koyeb's public HTTP edge only vouches for the last forwarded address.
  let ip = isKoyeb
    ? req.get('x-forwarded-for')?.split(',').at(-1)?.trim()
    : req.socket.remoteAddress;
  if (!ip || !isIP(ip)) {
    return throwCustomError(ERROR_MESSAGES.IP_UNIDENTIFIABLE, 400);
  }

  if (isKoyeb && cloudflarePeers?.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4')) {
    ip = req.get('cf-connecting-ip');
  }
  if (!ip || !isIP(ip)) {
    return throwCustomError(ERROR_MESSAGES.IP_UNIDENTIFIABLE, 400);
  }

  return ip;
};
