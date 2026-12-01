const http = require('http');

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'access-control-allow-origin': '*',
  });
  res.end(payload);
}

function publicSettings(settings) {
  const { edToken, aiApiKey, localApiToken, secrets, ...safe } = settings;
  return {
    ...safe,
    hasEdToken: Boolean(edToken),
    hasAiApiKey: Boolean(aiApiKey),
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) reject(new Error('Request body too large'));
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function startLocalApi({ store, runNow, listProviders, askKnowledge = null, onStatus = () => {} }) {
  const settings = store.getSettings();
  if (!settings.localApi?.enabled) return null;
  const port = Number(settings.localApi.port) || 47831;
  const token = settings.localApiToken;

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-allow-methods': 'GET, POST, OPTIONS',
      });
      return res.end();
    }

    if (req.method === 'GET' && url.pathname === '/api/v1/health') {
      return json(res, 200, {
        ok: true,
        service: 'ed-digest',
        version: 1,
        onboardingComplete: store.getSettings().onboardingComplete,
      });
    }
    if (req.method === 'GET' && url.pathname === '/api/v1/providers') {
      return json(res, 200, { providers: listProviders() });
    }

    if (req.headers.authorization !== `Bearer ${token}`) {
      return json(res, 401, { ok: false, error: 'Unauthorized' });
    }

    try {
      if (req.method === 'GET' && url.pathname === '/api/v1/settings') {
        return json(res, 200, publicSettings(store.getSettings()));
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/courses') {
        return json(res, 200, { courses: store.getSettings().selectedCourses || [] });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/digests') {
        return json(res, 200, {
          digests: store.listDigests(url.searchParams.get('courseId')),
        });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/today') {
        return json(res, 200, store.listPriorityFeed(url.searchParams.get('hours')));
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/actions') {
        return json(res, 200, { actions: store.listActions() });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/attention') {
        return json(res, 200, store.getAttention());
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/attention/thread') {
        const body = await readBody(req);
        return json(res, 200, {
          ok: true,
          attention: store.updateThreadAttention(body.key, body.patch || {}),
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/attention/viewed') {
        const body = await readBody(req);
        return json(res, 200, {
          ok: true,
          attention: store.markFeedViewed(Array.isArray(body.keys) ? body.keys : []),
        });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/knowledge/search') {
        return json(res, 200, {
          results: store.searchKnowledge(url.searchParams.get('q'), {
            courseId: url.searchParams.get('courseId'),
            limit: url.searchParams.get('limit'),
          }),
        });
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/knowledge/ask') {
        if (!askKnowledge) return json(res, 501, { ok: false, error: 'Knowledge answers unavailable' });
        const body = await readBody(req);
        return json(res, 200, { ok: true, ...(await askKnowledge(body.query, body.options || {})) });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/ignored-threads') {
        return json(res, 200, { ignoredThreads: store.getSettings().ignoredThreads || [] });
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/ignored-threads') {
        const thread = await readBody(req);
        return json(res, 200, { ok: true, ignoredThreads: store.ignoreThread(thread) });
      }
      const restoreMatch = url.pathname.match(/^\/api\/v1\/ignored-threads\/([^/]+)\/restore$/);
      if (req.method === 'POST' && restoreMatch) {
        return json(res, 200, {
          ok: true,
          ignoredThreads: store.restoreThread(decodeURIComponent(restoreMatch[1])),
        });
      }
      const digestMatch = url.pathname.match(/^\/api\/v1\/digests\/([\w.-]+)$/);
      if (req.method === 'GET' && digestMatch) {
        const digest = store.getDigest(digestMatch[1]);
        return digest ? json(res, 200, digest) : json(res, 404, { error: 'Not found' });
      }
      if (req.method === 'GET' && url.pathname === '/api/v1/runs/latest') {
        return json(res, 200, { run: store.getLastRun() });
      }
      if (req.method === 'POST' && url.pathname === '/api/v1/runs') {
        await readBody(req);
        const result = await runNow('本地 API');
        return json(res, result.ok ? 202 : 409, result);
      }
      return json(res, 404, { ok: false, error: 'Not found' });
    } catch (error) {
      return json(res, 500, { ok: false, error: error.message });
    }
  });

  server.on('error', (error) => onStatus(`本地 API 启动失败：${error.message}`));
  const host = settings.localApi.allowLan ? '0.0.0.0' : '127.0.0.1';
  server.listen(port, host, () => {
    onStatus(`本地 API：http://${host === '0.0.0.0' ? '局域网地址' : host}:${port}/api/v1`);
  });
  return server;
}

module.exports = { startLocalApi, publicSettings };
