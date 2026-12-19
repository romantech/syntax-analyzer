export function redactPageUrl<T extends { url: string; route?: string }>(event: T) {
  const { origin, pathname } = new URL(event.url);
  const path = pathname.startsWith('/editor/') ? '/editor' : pathname;
  if (!['/', '/analyzer', '/editor'].includes(path)) return null;
  return { ...event, url: origin + path, ...('route' in event && { route: path }) };
}
