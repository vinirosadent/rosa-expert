/* hydra-fx.js  ·  service worker da pagina publica rosa.expert/hydra/
 *
 * Problema que resolve: a rede do GitHub Pages (CDN), de vez em quando, entrega um arquivo de texto da peca
 * (app.js, three.module.js, data/*.json...) com status 200 e corpo VAZIO, e guarda essa copia vazia por ~10 min.
 * A peca, ao receber um app.js vazio, nunca arranca (fica em "Loading" para sempre).
 *
 * O que faz: para cada GET do proprio site, se a resposta vier 200 com content-length 0, pede o mesmo arquivo de novo
 * com "Range: bytes=0-" (a rede entrega esse caminho sem compressao e inteiro) e devolve o corpo completo.
 * Nao guarda nada em cache, nao altera nenhum arquivo da peca e nao mexe em respostas normais.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (new URL(r.url).origin !== self.location.origin) return;
  if (r.headers.has('range')) return;            // audio/video pedem por faixas: seguem direto
  e.respondWith(buscar(r));
});

async function buscar(r) {
  const resp = await fetch(r);
  if (resp.status !== 200 || resp.headers.get('content-length') !== '0') return resp;
  for (let i = 0; i < 3; i++) {
    try {
      const rr = await fetch(r.url, { headers: { Range: 'bytes=0-' }, cache: 'no-store', credentials: 'same-origin' });
      const len = rr.headers.get('content-length');
      if ((rr.status === 206 || rr.status === 200) && len !== '0') {
        const h = new Headers(rr.headers);
        h.delete('content-range'); h.delete('content-length');
        return new Response(rr.body, { status: 200, statusText: 'OK', headers: h });
      }
    } catch (err) { /* tenta de novo */ }
    await new Promise(ok => setTimeout(ok, 300 * (i + 1)));
  }
  return resp;                                   // nao deu: devolve o que veio (a pagina mostra o erro)
}
