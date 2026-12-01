#!/usr/bin/env node

const readline = require('readline');

const baseUrl = (process.env.ED_DIGEST_API_URL || 'http://127.0.0.1:47831/api/v1').replace(/\/+$/, '');
const token = process.env.ED_DIGEST_API_TOKEN || '';

async function api(path, options = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Ed Digest API ${res.status}`);
  return data;
}

const tools = [
  {
    name: 'list_courses',
    description: 'List courses selected by the user in Ed Digest.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_digests',
    description: 'List saved Ed forum digests, optionally filtered by course ID.',
    inputSchema: {
      type: 'object',
      properties: { courseId: { type: ['string', 'number'] } },
      additionalProperties: false,
    },
  },
  {
    name: 'get_digest',
    description: 'Read one complete digest by ID.',
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string' } },
      required: ['id'],
      additionalProperties: false,
    },
  },
  {
    name: 'run_digest',
    description: 'Start an incremental Ed scan and digest run.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'list_today',
    description: 'List the cross-course priority feed for the latest hours, ranked from urgent to low priority.',
    inputSchema: {
      type: 'object',
      properties: { hours: { type: 'number', minimum: 1, maximum: 168 } },
      additionalProperties: false,
    },
  },
  {
    name: 'list_ignored_threads',
    description: 'List Ed threads the user has muted from future scans and reminders.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'ignore_thread',
    description: 'Stop scanning and surfacing future updates for one Ed thread.',
    inputSchema: {
      type: 'object',
      properties: {
        courseId: { type: ['string', 'number'] },
        threadId: { type: ['string', 'number'] },
        number: { type: ['string', 'number'] },
        title: { type: 'string' },
        courseCode: { type: 'string' },
        courseName: { type: 'string' },
      },
      required: ['courseId', 'threadId'],
      additionalProperties: false,
    },
  },
  {
    name: 'restore_thread',
    description: 'Resume tracking future updates for one ignored thread key.',
    inputSchema: {
      type: 'object',
      properties: { key: { type: 'string' } },
      required: ['key'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_actions',
    description: 'List extracted course actions and deadlines, including completion state.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'search_knowledge',
    description: 'Search the local course digest knowledge base without calling an AI model.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        courseId: { type: ['string', 'number'] },
        limit: { type: 'number', minimum: 1, maximum: 100 },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'ask_knowledge',
    description: 'Answer a question using only cited course-digest sources and the configured model.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string' },
        courseId: { type: ['string', 'number'] },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'update_thread_attention',
    description: 'Update read, bookmark, snooze, priority, notification, or completed-action state for one thread.',
    inputSchema: {
      type: 'object',
      properties: {
        key: { type: 'string' },
        patch: { type: 'object' },
      },
      required: ['key', 'patch'],
      additionalProperties: false,
    },
  },
];

async function callTool(name, args) {
  if (!token) throw new Error('Set ED_DIGEST_API_TOKEN before starting the MCP server');
  if (name === 'list_courses') return api('/courses');
  if (name === 'list_digests') {
    const query = args.courseId == null ? '' : `?courseId=${encodeURIComponent(args.courseId)}`;
    return api(`/digests${query}`);
  }
  if (name === 'get_digest') return api(`/digests/${encodeURIComponent(args.id)}`);
  if (name === 'run_digest') return api('/runs', { method: 'POST', body: '{}' });
  if (name === 'list_today') {
    const query = args.hours == null ? '' : `?hours=${encodeURIComponent(args.hours)}`;
    return api(`/today${query}`);
  }
  if (name === 'list_ignored_threads') return api('/ignored-threads');
  if (name === 'ignore_thread') {
    return api('/ignored-threads', { method: 'POST', body: JSON.stringify(args) });
  }
  if (name === 'restore_thread') {
    return api(`/ignored-threads/${encodeURIComponent(args.key)}/restore`, { method: 'POST', body: '{}' });
  }
  if (name === 'list_actions') return api('/actions');
  if (name === 'search_knowledge') {
    const params = new URLSearchParams({ q: args.query });
    if (args.courseId != null) params.set('courseId', args.courseId);
    if (args.limit != null) params.set('limit', args.limit);
    return api(`/knowledge/search?${params}`);
  }
  if (name === 'ask_knowledge') {
    return api('/knowledge/ask', {
      method: 'POST',
      body: JSON.stringify({ query: args.query, options: { courseId: args.courseId } }),
    });
  }
  if (name === 'update_thread_attention') {
    return api('/attention/thread', { method: 'POST', body: JSON.stringify(args) });
  }
  throw new Error(`Unknown tool: ${name}`);
}

async function handle(message) {
  const { id, method, params = {} } = message;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params.protocolVersion || '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'ed-digest', version: '0.5.0' },
      },
    };
  }
  if (method === 'notifications/initialized') return null;
  if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
  if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools } };
  if (method === 'tools/call') {
    try {
      const result = await callTool(params.name, params.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
          structuredContent: result,
        },
      };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: error.message }],
        },
      };
    }
  }
  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  try {
    const response = await handle(JSON.parse(line));
    if (response) process.stdout.write(`${JSON.stringify(response)}\n`);
  } catch (error) {
    process.stdout.write(`${JSON.stringify({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: error.message },
    })}\n`);
  }
});
