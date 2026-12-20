import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import { getTrustedClientIp } from '@/utils/getTrustedClientIp';

export const ANALYZER_BROWSER_HEADER = 'X-Analyzer-Browser';
export const STATISTICS_HEADER = 'X-Analyzer-Statistics';
const COOKIE_NAME = 'analyzer_browser';
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const BROWSER_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const identifyAnalyzerClient: RequestHandler = (req, res, next) => {
  const { analyzerCookie } = req.app.locals;
  const ip = getTrustedClientIp(req);
  res.set('Cache-Control', 'private, no-store');
  req.analyzerClient = { ip };
  if (analyzerCookie && req.get(ANALYZER_BROWSER_HEADER) === '1') {
    const cookieName = analyzerCookie.secure
      ? `__Host-${COOKIE_NAME}`
      : COOKIE_NAME;
    const grantName = `${cookieName}_stats`;
    const options = {
      ...analyzerCookie,
      signed: true,
      httpOnly: true,
      sameSite: 'lax' as const,
      maxAge: COOKIE_MAX_AGE,
    };
    const signedId: unknown = req.signedCookies[cookieName];
    if (typeof signedId === 'string' && BROWSER_ID.test(signedId)) {
      req.analyzerClient.browserId = signedId;
    } else {
      const browserId = randomUUID();
      req.analyzerClient.browserId = browserId;
      res.cookie(cookieName, browserId, options);
    }

    const grant = `stats:${req.analyzerClient.browserId}`;
    if (req.get(STATISTICS_HEADER) === '1') {
      if (req.signedCookies[grantName] === grant) {
        req.analyzerClient.sharing = true;
      } else if (req.method === 'GET' && req.path === '/remaining-counts') {
        // Bind the grant to the browser before it can spend extra credits.
        res.cookie(grantName, grant, options);
      }
    } else if (req.signedCookies[grantName]) {
      res.clearCookie(grantName, {
        secure: analyzerCookie.secure,
        httpOnly: true,
        sameSite: 'lax',
      });
    }
  }
  next();
};
