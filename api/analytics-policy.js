// Cached versions of the web app still ask whether they can start sharing by default.
export default {
  fetch() {
    return Response.json(
      { requiresConsent: true },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  },
};
