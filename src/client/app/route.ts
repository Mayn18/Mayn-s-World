export function isWorldRoute(pathname: string): boolean {
  return pathname.replace(/\/+$/, '') === '/world';
}
