// Ed Discussion API 客户端(非官方 API,Bearer token 认证)
// Token 生成地址: https://edstem.org/au/settings/api-tokens (澳洲区,Monash 用这个)

const REGION_BASES = {
  au: 'https://edstem.org/api',
  us: 'https://us.edstem.org/api',
  eu: 'https://eu.edstem.org/api',
};

const REGION_WEB_BASES = {
  au: 'https://edstem.org/au',
  us: 'https://edstem.org/us',
  eu: 'https://edstem.org/eu',
};

class EdClient {
  constructor(token, region = 'au') {
    this.token = token;
    this.base = REGION_BASES[region] || REGION_BASES.au;
  }

  async request(path, params = {}) {
    const url = new URL(this.base + path);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${this.token}` },
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Ed API ${res.status} ${path}: ${body.slice(0, 200)}`);
    }
    return res.json();
  }

  // 用户信息 + 所有课程
  async getUser() {
    return this.request('/user');
  }

  // 课程的帖子列表(sort=new 按时间倒序)
  async listThreads(courseId, { limit = 50, offset = 0, sort = 'new' } = {}) {
    const data = await this.request(`/courses/${courseId}/threads`, { limit, offset, sort });
    return data.threads || [];
  }

  // 单帖详情(含回答和评论)
  async getThread(threadId) {
    const data = await this.request(`/threads/${threadId}`);
    return data.thread;
  }
}

function documentToText(document) {
  if (document == null) return '';
  if (typeof document === 'string') return document.trim();
  if (Array.isArray(document)) return document.map(documentToText).filter(Boolean).join('\n');
  if (typeof document === 'object') {
    return Object.values(document).map(documentToText).filter(Boolean).join('\n');
  }
  return String(document).trim();
}

function collectDocuments(thread) {
  const documents = [thread.document];
  const walk = (items) => {
    for (const item of items || []) {
      documents.push(item.document);
      walk(item.comments);
      walk(item.answers);
    }
  };
  walk(thread.answers);
  walk(thread.comments);
  return documents;
}

function extractUrls(thread) {
  const urls = new Set();
  const urlPattern = /https?:\/\/[^\s<>"'`\\]+/gi;
  for (const document of collectDocuments(thread)) {
    const text = documentToText(document).replace(/\\\//g, '/');
    for (const match of text.matchAll(urlPattern)) {
      const url = match[0]
        .replace(/[),.;:!?，。；：！？]+$/u, '')
        .replace(/&amp;/g, '&');
      try {
        const parsed = new URL(url);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') urls.add(url);
      } catch {
        // Ignore malformed strings that only resemble a URL.
      }
    }
  }
  return [...urls];
}

function threadWebUrl(region, courseId, threadId) {
  const base = REGION_WEB_BASES[region] || REGION_WEB_BASES.au;
  return `${base}/courses/${encodeURIComponent(courseId)}/discussion/${encodeURIComponent(threadId)}`;
}

// 把帖子详情(含嵌套回答/评论)拍平成纯文本,供 AI 阅读
function threadToText(thread, users = []) {
  const userMap = {};
  for (const u of users) userMap[u.id] = u;

  const who = (userId) => {
    const u = userMap[userId];
    if (!u) return '匿名/未知用户';
    const role = u.course_role || u.role || '';
    const isStaff = ['admin', 'staff', 'mentor', 'tutor', 'teacher'].includes(role);
    return `${u.name || '用户'}${isStaff ? `【教学人员:${role}】` : ''}`;
  };

  const lines = [];
  lines.push(`【帖子 #${thread.number}】${thread.title}`);
  lines.push(`类型: ${thread.type} | 分类: ${thread.category || '无'} | 发布: ${thread.created_at}`);
  if (thread.is_pinned) lines.push('⚠ 置顶帖');
  if (thread.is_answered) lines.push('状态: 已解答');
  lines.push(`作者: ${who(thread.user_id)}`);
  lines.push(`正文: ${documentToText(thread.document)}`);

  const walk = (items, label, depth) => {
    for (const item of items || []) {
      const indent = '  '.repeat(depth);
      lines.push(`${indent}[${label}] ${who(item.user_id)}: ${documentToText(item.document)}`);
      walk(item.comments, '追评', depth + 1);
    }
  };
  walk(thread.answers, '回答', 1);
  walk(thread.comments, '评论', 1);

  return lines.join('\n');
}

function threadToRecord(thread, users, { region = 'au', courseId } = {}) {
  return {
    id: thread.id,
    number: thread.number,
    title: thread.title || 'Untitled',
    type: thread.type || 'post',
    category: thread.category || '无',
    isAnswered: Boolean(thread.is_answered),
    isPinned: Boolean(thread.is_pinned),
    createdAt: thread.created_at || null,
    text: threadToText(thread, users),
    links: extractUrls(thread),
    sourceUrl: threadWebUrl(region, courseId, thread.id),
  };
}

module.exports = {
  EdClient,
  threadToText,
  threadToRecord,
  documentToText,
  extractUrls,
  threadWebUrl,
  REGION_BASES,
  REGION_WEB_BASES,
};
