export type StorageBackend = 'turso' | 'upstash' | 'memory' | 'unconfigured';
export function selectStorage(turso: boolean, upstash: boolean, production: boolean): StorageBackend {
  return turso ? 'turso' : upstash ? 'upstash' : production ? 'unconfigured' : 'memory';
}
export function isAllowedTunnelHost(host: string): boolean {
  return /^[a-z0-9-]+\.(?:loca\.lt|localtunnel\.me)$/i.test(host);
}
