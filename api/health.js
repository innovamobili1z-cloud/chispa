import { sendJson } from './_utils.js';
import { getRoomCount, getStorageStatus } from '../lib/roomStore.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  try {
    const status = getStorageStatus();
    const rooms = await getRoomCount();
    return sendJson(res, 200, {
      ok: true,
      mode: status.mode,
      storageConfigured: status.storageConfigured,
      vercelMisconfigured: status.vercelMisconfigured,
      rooms,
      ...(status.warning ? { warning: status.warning } : {}),
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err?.message || 'Error interno en /api/health',
    });
  }
}
