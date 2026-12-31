import { Server } from '@hocuspocus/server';

// Laboratorio estrictamente local. No exponer por proxy, túnel ni red pública.
const server = new Server({
  name: 'collabspace-local-lab', address: '127.0.0.1', port: 1234,
  websocketOptions: { maxPayload: 64 * 1024 },
  async onUpgrade({ request, socket }) {
    if (request.headers.origin !== 'http://127.0.0.1:3000') {
      socket.destroy();
      throw new Error('Origen no permitido en el laboratorio');
    }
  },
  async onAuthenticate({ documentName }) {
    // Esto limita la sala, NO autentica a un usuario.
    if (documentName !== 'collabspace-lab') throw new Error('Sala no permitida');
  },
});
await server.listen();
