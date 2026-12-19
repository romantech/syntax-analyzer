// EEA, UK and Korea. Treat unknown locations as requiring an explicit choice.
const optIn = new Set(
  'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE GB KR'.split(
    ' ',
  ),
);

export default {
  fetch(request) {
    const country = request.headers.get('x-vercel-ip-country');
    const known =
      country &&
      /^[A-Z]{2}$/.test(country) &&
      country !== 'ZZ' &&
      new Intl.DisplayNames('en', { type: 'region', fallback: 'none' }).of(country);
    return Response.json(
      { requiresConsent: !known || optIn.has(country) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  },
};
