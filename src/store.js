const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { normalizeAiConfig } = require('./providers');
const { priorityRank } = require('./priorities');
const { buildSearchQuery, scoreDocument } = require('./search');
const {
  normalizeAttention,
  applyPriorityPreferences,
  sortAttentionItems,
} = require('./attention');

const DEFAULTS = {
  schemaVersion: 2,
  onboardingComplete: false,
  interfaceLanguage: 'zh-CN',
  summaryLanguage: 'zh-CN',
  edRegion: 'au',
  selectedCourseIds: [],
  selectedCourses: [],
  ignoredThreads: [],
  initialSyncMode: 'fromNow',
  schedule: {
    enabled: true,
    times: ['08:00', '20:00'],
  },
  ai: normalizeAiConfig({ providerId: 'deepseek' }),
  localApi: {
    enabled: true,
    port: 47831,
    allowLan: false,
  },
  privacy: {
    crashReports: false,
  },
  update: {
    autoCheck: true,
    autoDownload: true,
    feedUrl: '',
  },
  feedback: {
    uploadUrl: '',
    uploadToken: '',
  },
};

class Store {
  constructor(baseDir, safeStorage = null) {
    this.baseDir = baseDir;
    this.safeStorage = safeStorage;
    this.digestDir = path.join(baseDir, 'digests');
    fs.mkdirSync(this.baseDir, { recursive: true });
    fs.mkdirSync(this.digestDir, { recursive: true });
  }

  _read(file, fallback) {
    try {
      return JSON.parse(fs.readFileSync(path.join(this.baseDir, file), 'utf8'));
    } catch {
      return fallback;
    }
  }

  _write(file, data) {
    const target = path.join(this.baseDir, file);
    const temp = `${target}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(data, null, 2));
    fs.renameSync(temp, target);
  }

  _encrypt(value) {
    if (!value) return '';
    if (!this.safeStorage?.isEncryptionAvailable()) {
      throw new Error('当前系统无法使用安全凭证存储');
    }
    return this.safeStorage.encryptString(value).toString('base64');
  }

  _decrypt(value) {
    if (!value) return '';
    try {
      return this.safeStorage.decryptString(Buffer.from(value, 'base64'));
    } catch {
      return '';
    }
  }

  _newApiToken() {
    return crypto.randomBytes(24).toString('base64url');
  }

  _migrateLegacy(stored) {
    const legacyEdToken = stored.edToken || this._decrypt(stored.secrets?.edToken);
    const legacyAiKey = stored.anthropicKey || this._decrypt(stored.secrets?.anthropicKey);
    return {
      ...DEFAULTS,
      onboardingComplete: false,
      edRegion: stored.edRegion || 'au',
      selectedCourseIds: stored.courseIds || [],
      schedule: {
        enabled: true,
        times: stored.times || ['08:00', '20:00'],
      },
      ai: normalizeAiConfig({
        providerId: legacyAiKey ? 'anthropic' : 'deepseek',
        model: legacyAiKey ? stored.model : undefined,
      }),
      edToken: legacyEdToken,
      aiApiKey: legacyAiKey,
      localApiToken: this._newApiToken(),
    };
  }

  getSettings() {
    const stored = this._read('settings.json', null);
    if (!stored) {
      const initial = {
        ...DEFAULTS,
        schedule: { ...DEFAULTS.schedule },
        ai: { ...DEFAULTS.ai },
        localApi: { ...DEFAULTS.localApi },
        privacy: { ...DEFAULTS.privacy },
        update: { ...DEFAULTS.update },
        feedback: { ...DEFAULTS.feedback },
        edToken: '',
        aiApiKey: '',
        localApiToken: this._newApiToken(),
      };
      this.saveSettings(initial);
      return initial;
    }

    if (stored.schemaVersion !== 2) {
      const migrated = this._migrateLegacy(stored);
      this.saveSettings(migrated);
      return migrated;
    }

    const aiApiKey = this._decrypt(stored.secrets?.aiApiKey);
    let ai = { ...DEFAULTS.ai, ...stored.ai };
    // 修正 0.1 版无 Claude Key 用户迁移时遗留的跨厂商模型名。
    if (!aiApiKey && ai.providerId === 'deepseek' && /^claude-/i.test(ai.model || '')) {
      ai = normalizeAiConfig({ providerId: 'deepseek' });
    }
    // 0.2.0 initially defaulted to Flash and legacy aliases were retired.
    // Move existing DeepSeek users onto the current one-click V4 Pro default.
    if (ai.providerId === 'deepseek' && ['deepseek-v4-flash', 'deepseek-chat', 'deepseek-reasoner'].includes(ai.model)) {
      ai = normalizeAiConfig({ providerId: 'deepseek' });
    }
    return {
      ...DEFAULTS,
      ...stored,
      schedule: { ...DEFAULTS.schedule, ...stored.schedule },
      ai,
      localApi: { ...DEFAULTS.localApi, ...stored.localApi },
      privacy: { ...DEFAULTS.privacy, ...stored.privacy },
      update: { ...DEFAULTS.update, ...stored.update },
      feedback: { ...DEFAULTS.feedback, ...stored.feedback },
      edToken: this._decrypt(stored.secrets?.edToken),
      aiApiKey,
      localApiToken: this._decrypt(stored.secrets?.localApiToken) || this._newApiToken(),
    };
  }

  saveSettings(settings) {
    const {
      edToken = '',
      aiApiKey = '',
      localApiToken = this._newApiToken(),
      secrets: _oldSecrets,
      ...publicSettings
    } = settings;
    this._write('settings.json', {
      ...publicSettings,
      schemaVersion: 2,
      secrets: {
        edToken: this._encrypt(edToken),
        aiApiKey: this._encrypt(aiApiKey),
        localApiToken: this._encrypt(localApiToken),
      },
    });
  }

  ignoreThread(thread) {
    const settings = this.getSettings();
    const courseId = String(thread?.courseId || '');
    const threadId = String(thread?.threadId || thread?.id || '');
    if (!courseId || !threadId) throw new Error('无法识别要忽略的帖子');
    const key = `${courseId}:${threadId}`;
    const existing = (settings.ignoredThreads || []).filter((item) => item.key !== key);
    settings.ignoredThreads = [
      ...existing,
      {
        key,
        courseId,
        threadId,
        number: thread.number ?? '',
        title: String(thread.title || ''),
        courseCode: String(thread.courseCode || ''),
        courseName: String(thread.courseName || ''),
        ignoredAt: new Date().toISOString(),
      },
    ];
    this.saveSettings(settings);
    return settings.ignoredThreads;
  }

  restoreThread(key) {
    const settings = this.getSettings();
    settings.ignoredThreads = (settings.ignoredThreads || []).filter((item) => item.key !== String(key));
    this.saveSettings(settings);
    return settings.ignoredThreads;
  }

  getCourses() {
    return this._read('courses.json', []);
  }

  saveCourses(courses) {
    this._write('courses.json', courses);
  }

  getState() {
    return this._read('state.json', { threads: {}, lastRun: null });
  }

  getAttention() {
    return normalizeAttention(this._read('attention.json', null) || {});
  }

  saveAttention(attention) {
    this._write('attention.json', normalizeAttention(attention));
  }

  updateThreadAttention(key, patch = {}) {
    if (!/^[^:]+:.+$/.test(String(key))) throw new Error('无效的帖子标识');
    const attention = this.getAttention();
    const previous = attention.threads[key] || {};
    const next = { ...previous, ...patch, updatedAt: new Date().toISOString() };
    for (const field of ['readAt', 'snoozedUntil', 'priorityOverride', 'notifyMode']) {
      if (patch[field] === null || patch[field] === '') delete next[field];
    }
    attention.threads[key] = next;
    this.saveAttention(attention);
    return next;
  }

  toggleCompletedAction(key, actionId) {
    if (!/^[^:]+:.+$/.test(String(key))) throw new Error('无效的帖子标识');
    const id = String(actionId || '');
    if (!id) throw new Error('无效的行动项标识');
    const attention = this.getAttention();
    const previous = attention.threads[key] || {};
    const completed = new Set((previous.completedActions || []).map(String));
    if (completed.has(id)) completed.delete(id);
    else completed.add(id);
    const next = {
      ...previous,
      completedActions: [...completed],
      updatedAt: new Date().toISOString(),
    };
    attention.threads[key] = next;
    this.saveAttention(attention);
    return next;
  }

  markFeedViewed(keys = []) {
    const attention = this.getAttention();
    const now = new Date().toISOString();
    attention.lastViewedAt = now;
    for (const key of keys) {
      attention.threads[key] = {
        ...(attention.threads[key] || {}),
        readAt: now,
        updatedAt: now,
      };
    }
    this.saveAttention(attention);
    return attention;
  }

  updateCourseRule(courseId, rule = {}) {
    const attention = this.getAttention();
    const key = String(courseId);
    attention.courseRules[key] = {
      ...(attention.courseRules[key] || {}),
      ...rule,
      updatedAt: new Date().toISOString(),
    };
    this.saveAttention(attention);
    return attention.courseRules[key];
  }

  updateNotificationPolicy(policy = {}) {
    const attention = this.getAttention();
    attention.notificationPolicy = {
      ...attention.notificationPolicy,
      ...policy,
    };
    this.saveAttention(attention);
    return attention.notificationPolicy;
  }

  saveState(state) {
    this._write('state.json', state);
  }

  saveDigests(digests) {
    for (const digest of digests || []) {
      const file = path.join(this.digestDir, `${digest.id}.json`);
      fs.writeFileSync(file, JSON.stringify(digest, null, 2));
    }
  }

  saveRun(run) {
    this._write('last-run.json', run);
  }

  getLastRun() {
    return this._read('last-run.json', null);
  }

  /** Currently tracked course ids. Untracked digests stay on disk but are soft-hidden from feeds. */
  selectedCourseIdSet() {
    return new Set((this.getSettings().selectedCourseIds || []).map(String));
  }

  isCourseTracked(courseId) {
    return this.selectedCourseIdSet().has(String(courseId));
  }

  listDigests(courseId = null) {
    const tracked = this.selectedCourseIdSet();
    if (courseId != null && !tracked.has(String(courseId))) return [];

    const files = fs.readdirSync(this.digestDir).filter((file) => file.endsWith('.json'));
    const items = files.map((file) => {
      try {
        const digest = JSON.parse(fs.readFileSync(path.join(this.digestDir, file), 'utf8'));
        if (courseId != null && String(digest.courseId) !== String(courseId)) return null;
        if (courseId == null && !tracked.has(String(digest.courseId))) return null;
        return {
          id: digest.id,
          courseId: digest.courseId || 'legacy',
          courseCode: digest.courseCode || '',
          courseName: digest.courseName || digest.title || '历史汇总',
          createdAt: digest.createdAt,
          title: digest.title,
          updatedThreads: digest.updatedThreads ?? digest.stats?.updatedThreads ?? 0,
          mode: digest.mode || 'summary',
        };
      } catch {
        return null;
      }
    }).filter(Boolean);
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getDigest(id) {
    const safe = String(id || '').replace(/[^\w.-]+/g, '-');
    if (!safe || !/^[\w.-]+$/.test(safe)) return null;
    for (const candidate of [...new Set([safe, String(id || '')])]) {
      if (!candidate) continue;
      try {
        return JSON.parse(fs.readFileSync(path.join(this.digestDir, `${candidate}.json`), 'utf8'));
      } catch {
        // try next candidate
      }
    }
    return null;
  }

  listPriorityFeed(hours = 24) {
    const safeHours = Math.min(168, Math.max(1, Number(hours) || 24));
    const cutoff = Date.now() - safeHours * 60 * 60 * 1000;
    const ignored = new Set((this.getSettings().ignoredThreads || []).map((item) => item.key));
    const attention = this.getAttention();
    const deduped = new Map();
    const recent = this.listDigests().filter((item) => new Date(item.createdAt).getTime() >= cutoff);
    for (const metadata of recent.reverse()) {
      const digest = this.getDigest(metadata.id);
      if (!Array.isArray(digest?.threadSummaries)) continue;
      for (const thread of digest.threadSummaries) {
        const key = `${digest.courseId}:${thread.id}`;
        if (!thread.id || ignored.has(key)) continue;
        const enriched = applyPriorityPreferences(thread, digest.courseId, attention);
        if (enriched.attention.isSnoozed) continue;
        deduped.set(key, {
          key,
          courseId: digest.courseId,
          courseCode: digest.courseCode || '',
          courseName: digest.courseName || digest.title || '',
          digestId: digest.id,
          createdAt: digest.createdAt,
          thread: enriched,
        });
      }
    }
    const items = sortAttentionItems([...deduped.values()]);
    return {
      generatedAt: new Date().toISOString(),
      hours: safeHours,
      lastViewedAt: attention.lastViewedAt,
      items,
    };
  }

  searchKnowledge(query, { courseId = null, limit = 30 } = {}) {
    const parsedQuery = buildSearchQuery(query);
    if (!parsedQuery.concepts.length) return [];
    const attention = this.getAttention();
    const latestThreads = new Map();
    for (const metadata of this.listDigests(courseId)) {
      const digest = this.getDigest(metadata.id);
      // Listing digests are update checklists; keep them out of the knowledge index.
      if (!digest || digest.mode === 'listing') continue;
      for (const thread of digest?.threadSummaries || []) {
        const key = `${digest.courseId}:${thread.id}`;
        if (!thread.id || latestThreads.has(key)) continue;
        latestThreads.set(key, { digest, thread });
      }
    }

    const results = [];
    for (const { digest, thread } of latestThreads.values()) {
      const relevance = scoreDocument(thread, parsedQuery);
      if (!relevance) continue;
      results.push({
        ...relevance,
        digestId: digest.id,
        createdAt: digest.createdAt,
        courseId: digest.courseId,
        courseCode: digest.courseCode || '',
        courseName: digest.courseName || digest.title || '',
        thread: applyPriorityPreferences(thread, digest.courseId, attention),
      });
    }
    return results
      .sort((a, b) => b.score - a.score || String(b.createdAt).localeCompare(String(a.createdAt)))
      .slice(0, Math.min(100, Math.max(1, Number(limit) || 30)));
  }

  listActions() {
    const attention = this.getAttention();
    const latestThreads = new Map();
    for (const metadata of this.listDigests()) {
      const digest = this.getDigest(metadata.id);
      for (const thread of digest?.threadSummaries || []) {
        const key = `${digest.courseId}:${thread.id}`;
        if (latestThreads.has(key)) continue;
        latestThreads.set(key, { digest, thread: applyPriorityPreferences(thread, digest.courseId, attention) });
      }
    }
    const actions = [];
    for (const [key, { digest, thread }] of latestThreads) {
      const completed = new Set((thread.attention?.completedActions || []).map(String));
      const explicitActions = thread.actions || [];
      const inferredActions = !explicitActions.length &&
        ['assessment', 'announcement'].includes(thread.category) &&
        /(必须|需要|请|截止|提交|登录|启用|\bmust\b|\bneed\b|\bsubmit\b|\bdeadline\b)/i.test(`${thread.title || ''} ${thread.oneLine || ''}`)
        ? [{
          id: `legacy-${thread.number}`,
          title: thread.oneLine,
          dueAt: '',
          kind: thread.category === 'assessment' ? 'assessment' : 'follow-up',
          details: '根据旧版摘要推断；请打开原帖确认后再执行。',
          inferred: true,
        }]
        : [];
      for (const action of explicitActions.length ? explicitActions : inferredActions) {
        actions.push({
          ...action,
          key,
          completed: completed.has(String(action.id)),
          courseId: digest.courseId,
          courseCode: digest.courseCode || '',
          courseName: digest.courseName || digest.title || '',
          threadId: thread.id,
          threadNumber: thread.number,
          threadTitle: thread.title,
          sourceUrl: thread.sourceUrl,
          priority: thread.priority,
        });
      }
    }
    return actions.sort((a, b) =>
      Number(a.completed) - Number(b.completed) ||
      (a.dueAt ? new Date(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER) -
        (b.dueAt ? new Date(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER) ||
      priorityRank(a.priority) - priorityRank(b.priority));
  }
}

module.exports = { Store, DEFAULTS };
