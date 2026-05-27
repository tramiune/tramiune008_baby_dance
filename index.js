import { onRequestPost as onCassoRequestPost } from './functions/api/casso-webhook.js';
import { getR2TemplatesUrl } from './functions/shared/worker-env.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method;

    if (url.pathname === '/api/casso-webhook' && method === 'POST') {
      return onCassoRequestPost({ request, env });
    }

    if (url.pathname === '/api/templates' && method === 'GET') {
      const r2Url = getR2TemplatesUrl(env);
      if (!r2Url) {
        return Response.json({ error: 'Chưa cấu hình R2_TEMPLATES_URL' }, { status: 503 });
      }
      const r2Res = await fetch(r2Url);
      return new Response(r2Res.body, {
        status: r2Res.status,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'public, max-age=300'
        }
      });
    }

    return new Response('Not Found', { status: 404 });
  }
};
