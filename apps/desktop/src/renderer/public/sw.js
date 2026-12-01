// Sem cache de API, fotos ou dados de clientes. Operação depende do servidor local.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate')
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>Sem conexão com a loja</h1><p>Conecte ao Wi-Fi da loja e reabra o PetShop.</p></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          )
      )
    );
});
