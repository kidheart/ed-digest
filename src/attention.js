const { derivePriority, normalizePriority, priorityRank } = require('./priorities');

const DEFAULT_ATTENTION = {
  schemaVersion: 1,
  lastViewedAt: null,
  threads: {},
  courseRules: {},
  notificationPolicy: {
    urgent: true,
    important: false,
  },
};

function normalizeAttention(value = {}) {
  return {
    ...DEFAULT_ATTENTION,
    ...value,
    threads: value.threads && typeof value.threads === 'object' ? value.threads : {},
    courseRules: value.courseRules && typeof value.courseRules === 'object' ? value.courseRules : {},
    notificationPolicy: {
      ...DEFAULT_ATTENTION.notificationPolicy,
      ...(value.notificationPolicy || {}),
    },
  };
}

function threadAttention(attention, key) {
  return normalizeAttention(attention).threads[key] || {};
}

function applyPriorityPreferences(thread, courseId, attention, now = new Date()) {
  const normalized = normalizeAttention(attention);
  const key = `${courseId}:${thread.id}`;
  const state = normalized.threads[key] || {};
  const courseRule = normalized.courseRules[String(courseId)] || {};
  let priority = normalizePriority(thread.priority, derivePriority(thread));
  const categoryOverride = courseRule.categoryPriorities?.[thread.category];
  if (categoryOverride) priority = normalizePriority(categoryOverride, priority);
  const text = `${thread.title || ''}\n${thread.oneLine || ''}`.toLowerCase();
  for (const rule of courseRule.keywordRules || []) {
    if (rule?.keyword && text.includes(String(rule.keyword).toLowerCase())) {
      priority = normalizePriority(rule.priority, priority);
    }
  }
  if (state.priorityOverride) priority = normalizePriority(state.priorityOverride, priority);
  const snoozedUntil = state.snoozedUntil ? new Date(state.snoozedUntil) : null;
  return {
    ...thread,
    priority,
    attention: {
      ...state,
      isRead: Boolean(state.readAt),
      isBookmarked: Boolean(state.bookmarked),
      isSnoozed: Boolean(snoozedUntil && snoozedUntil > now),
    },
  };
}

function sortAttentionItems(items) {
  return [...items].sort((a, b) => {
    const aThread = a.thread || a;
    const bThread = b.thread || b;
    return Number(Boolean(aThread.attention?.isRead)) - Number(Boolean(bThread.attention?.isRead)) ||
      priorityRank(aThread.priority) - priorityRank(bThread.priority) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}

module.exports = {
  DEFAULT_ATTENTION,
  normalizeAttention,
  threadAttention,
  applyPriorityPreferences,
  sortAttentionItems,
};
