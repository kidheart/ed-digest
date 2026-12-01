const { EdClient, threadToRecord, threadWebUrl } = require('./edClient');
const crypto = require('crypto');
const { summarizeCourse } = require('./summarizer');
const { getProvider } = require('./providers');
const { derivePriority, normalizePriority, priorityRank } = require('./priorities');

const MAX_THREAD_CHARS = 8000;
const SCAN_LIMIT = 100;

function signature(thread) {
  return [
    thread.created_at || '',
    thread.updated_at || '',
    thread.reply_count ?? thread.answers?.length ?? 0,
    thread.comment_count ?? thread.comments?.length ?? 0,
    thread.is_answered ? 1 : 0,
  ].join('|');
}

function courseLabel(course) {
  return `${course.code || ''} ${course.name || ''}`.trim() || `Course ${course.id}`;
}

function normalizeCourses(userInfo) {
  return (userInfo.courses || [])
    .map((entry) => entry.course || entry)
    .filter((course) => course?.id)
    .map((course) => ({
      id: course.id,
      code: course.code || '',
      name: course.name || '',
      status: course.status || 'unknown',
      year: course.year || null,
      session: course.session || course.period || '',
      createdAt: course.created_at || null,
    }))
    .sort((a, b) => {
      const statusScore = (status) => status === 'active' ? 0 : status === 'archived' ? 2 : 1;
      return statusScore(a.status) - statusScore(b.status) ||
        String(b.year || '').localeCompare(String(a.year || '')) ||
        courseLabel(a).localeCompare(courseLabel(b));
    });
}

async function scanEdCourses(token, preferredRegion = 'auto') {
  const knownRegions = ['au', 'us', 'eu'];
  const regions = knownRegions.includes(preferredRegion)
    ? [preferredRegion, ...knownRegions.filter((region) => region !== preferredRegion)]
    : knownRegions;
  const failures = [];

  for (const region of regions) {
    try {
      const ed = new EdClient(token, region);
      const userInfo = await ed.getUser();
      return {
        region,
        user: {
          id: userInfo.user?.id,
          name: userInfo.user?.name || '',
        },
        courses: normalizeCourses(userInfo),
      };
    } catch (error) {
      failures.push(`${region}: ${error.message}`);
    }
  }

  throw new Error(`无法连接 Ed。请确认 Token 正确且尚未撤销。已自动检查 Australia/Malaysia、United States 和 Europe。\n${failures.join('\n')}`);
}

function selectedCourses(settings, allCourses) {
  const wanted = new Set((settings.selectedCourseIds || []).map(String));
  if (wanted.size === 0) return [];
  const metadata = new Map((settings.selectedCourses || []).map((course) => [String(course.id), course]));
  return allCourses
    .filter((course) => wanted.has(String(course.id)))
    .map((course) => ({ ...course, ...metadata.get(String(course.id)) }));
}

async function initializeBaseline(settings, state, onProgress = () => {}) {
  const ed = new EdClient(settings.edToken, settings.edRegion);
  const userInfo = await ed.getUser();
  const courses = selectedCourses(settings, normalizeCourses(userInfo));
  if (courses.length === 0) throw new Error('请至少选择一门课程');
  const threads = { ...(state.threads || {}) };
  let tracked = 0;

  for (const course of courses) {
    onProgress({ stage: 'baseline', courseId: course.id, message: `正在建立 ${courseLabel(course)} 的更新基线…` });
    const list = await ed.listThreads(course.id, { limit: SCAN_LIMIT, sort: 'new' });
    for (const thread of list) {
      threads[`${course.id}:${thread.id}`] = signature(thread);
      tracked += 1;
    }
  }
  return {
    threads,
    lastRun: new Date().toISOString(),
    baselineInitialized: true,
    tracked,
  };
}

const CATEGORY_LABELS = {
  'zh-CN': {
    announcement: '重要公告',
    assessment: '作业、考试与评分',
    qa: '问题与已确认答案',
    unresolved: '尚未解决',
    resources: '资料、工具与链接',
    other: '其他有用信息',
  },
  en: {
    announcement: 'Important announcements',
    assessment: 'Assessments, exams and grading',
    qa: 'Questions and confirmed answers',
    unresolved: 'Unresolved',
    resources: 'Resources, tools and links',
    other: 'Other useful information',
  },
};

function digestCopy(language = 'zh-CN') {
  if (language === 'en') {
    return {
      threadDigest: 'One-line digest for every thread',
      source: 'Open original thread',
      originalLinks: 'Original links',
      details: 'Key details',
      modules: 'Topic modules',
      overall: 'Overall course summary',
      noSummary: 'No AI summary was generated; this preview comes from the original thread.',
    };
  }
  return {
    threadDigest: '逐帖一句话摘要',
    source: '打开原帖',
    originalLinks: '原帖及回复中的链接',
    details: '关键信息',
    modules: '分类专题',
    overall: '课程更新总览',
    noSummary: '未生成 AI 摘要，以下内容来自原帖预览。',
  };
}

function previewFromRecord(record) {
  const body = record.text
    .replace(/\s+/g, ' ')
    .replace(/^【帖子[^】]*】[^|]+/u, '')
    .trim()
    .slice(0, 180);
  return body || record.title;
}

function extractDelta(previousText = '', currentText = '') {
  if (!previousText || !currentText || previousText === currentText) return '';
  if (currentText.startsWith(previousText)) return currentText.slice(previousText.length).trim().slice(0, 5000);
  const previousLines = new Set(previousText.split('\n').map((line) => line.trim()).filter(Boolean));
  return currentText.split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !previousLines.has(line))
    .join('\n')
    .slice(0, 5000);
}

function textLineHashes(text = '') {
  return text.split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => crypto.createHash('sha256').update(line).digest('hex'));
}

function extractDeltaFromHashes(previousHashes = [], currentText = '') {
  if (!previousHashes.length) return '';
  const previous = new Set(previousHashes);
  return currentText.split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !previous.has(crypto.createHash('sha256').update(line).digest('hex')))
    .join('\n')
    .slice(0, 5000);
}

function enrichThreadSummaries(records, structured = null) {
  const summaries = new Map(
    (structured?.threads || []).map((item) => [String(item.number), item]),
  );
  return records.map((record) => {
    const summary = summaries.get(String(record.number)) || {};
    return {
      id: record.id,
      number: record.number,
      title: record.title,
      sourceUrl: record.sourceUrl,
      links: record.links || [],
      oneLine: String(summary.oneLine || previewFromRecord(record)).trim(),
      category: summary.category || 'other',
      priority: normalizePriority(
        summary.priority,
        derivePriority({ ...record, oneLine: summary.oneLine, category: summary.category || 'other' }),
      ),
      priorityReason: String(summary.priorityReason || '').trim(),
      changeSummary: String(summary.changeSummary || '').trim(),
      sourceLevel: summary.sourceLevel || (record.text.includes('【教学人员:') ? 'staff' : record.isAnswered ? 'accepted' : 'unresolved'),
      evidence: Array.isArray(summary.evidence) ? summary.evidence : [],
      actions: Array.isArray(summary.actions) ? summary.actions : [],
      details: Array.isArray(summary.details) ? summary.details : [],
      isAnswered: record.isAnswered,
      isPinned: record.isPinned,
    };
  });
}

function renderStructuredMarkdown({
  courseName,
  threadSummaries,
  categorySummaries = {},
  overallSummary = '',
  language = 'zh-CN',
  aiAvailable = true,
}) {
  const copy = digestCopy(language);
  const labels = CATEGORY_LABELS[language] || CATEGORY_LABELS['zh-CN'];
  const lines = [`# ${courseName}`, '', `## ${copy.threadDigest}`, ''];
  if (!aiAvailable) lines.push(`> ${copy.noSummary}`, '');

  for (const thread of threadSummaries) {
    lines.push(`### #${thread.number} · ${thread.title}`);
    lines.push('');
    lines.push(thread.oneLine);
    lines.push('');
    lines.push(`- ${labels[thread.category] || labels.other}`);
    lines.push(`- [${copy.source}](${thread.sourceUrl})`);
    if (thread.details.length) {
      lines.push(`- **${copy.details}**`);
      for (const detail of thread.details) lines.push(`  - ${detail}`);
    }
    if (thread.links.length) {
      lines.push(`- **${copy.originalLinks}**`);
      for (const url of thread.links) lines.push(`  - ${url}`);
    }
    lines.push('');
  }

  lines.push(`## ${copy.modules}`, '');
  for (const category of Object.keys(labels)) {
    const members = threadSummaries.filter((item) => item.category === category);
    const summary = categorySummaries[category];
    if (!members.length && !summary) continue;
    lines.push(`### ${labels[category]}`);
    lines.push('');
    if (summary) lines.push(summary, '');
    lines.push(`相关帖子：${members.map((item) => `#${item.number}`).join('、')}`);
    lines.push('');
  }

  lines.push(`## ${copy.overall}`, '');
  lines.push(overallSummary || threadSummaries.map((item) => item.oneLine).join(' '));
  return lines.join('\n');
}

async function runDigest(settings, state, onProgress = () => {}) {
  const ed = new EdClient(settings.edToken, settings.edRegion);
  onProgress({ stage: 'courses', message: '正在读取已选择的课程…' });
  const userInfo = await ed.getUser();
  const courses = selectedCourses(settings, normalizeCourses(userInfo));
  if (courses.length === 0) throw new Error('尚未选择课程，请先打开设置完成课程选择');

  const nextThreads = { ...(state.threads || {}) };
  const threadSnapshots = { ...(state.threadSnapshots || {}) };
  const digests = [];
  const errors = [];
  let updatedThreads = 0;
  const totalUsage = { inputTokens: 0, outputTokens: 0, requests: 0 };
  const provider = getProvider(settings.ai?.providerId);
  const aiAvailable = Boolean(settings.aiApiKey) || provider.apiKeyOptional;
  const ignoredKeys = new Set((settings.ignoredThreads || []).map((item) => item.key));

  for (const course of courses) {
    const label = courseLabel(course);
    onProgress({ stage: 'scan', courseId: course.id, message: `扫描 ${label}…` });
    let list;
    try {
      list = await ed.listThreads(course.id, { limit: SCAN_LIMIT, sort: 'new' });
    } catch (error) {
      errors.push({ courseId: course.id, courseName: label, error: error.message });
      continue;
    }

    for (const thread of list) {
      const key = `${course.id}:${thread.id}`;
      if (ignoredKeys.has(key)) nextThreads[key] = signature(thread);
    }
    const changed = list.filter((thread) => {
      const key = `${course.id}:${thread.id}`;
      return !ignoredKeys.has(key) && nextThreads[key] !== signature(thread);
    });
    if (changed.length === 0) continue;

    onProgress({
      stage: 'details',
      courseId: course.id,
      message: `${label}：读取 ${changed.length} 个有更新的帖子…`,
    });
    const records = [];
    const pendingSignatures = {};
    for (const thread of changed) {
      try {
        const detail = await ed.getThread(thread.id);
        const record = threadToRecord(detail, detail.users || [], {
          region: settings.edRegion,
          courseId: course.id,
        });
        if (record.text.length > MAX_THREAD_CHARS) {
          record.text = `${record.text.slice(0, MAX_THREAD_CHARS)}\n…(内容过长已截断)`;
        }
        const key = `${course.id}:${thread.id}`;
        const previous = threadSnapshots[key] || {};
        record.previousText = '';
        record.previousSummary = previous.oneLine || '';
        record.deltaText = previous.lineHashes?.length
          ? extractDeltaFromHashes(previous.lineHashes, record.text)
          : extractDelta(previous.text || '', record.text);
        records.push(record);
        pendingSignatures[`${course.id}:${thread.id}`] = signature(thread);
        await new Promise((resolve) => setTimeout(resolve, 180));
      } catch (error) {
        records.push({
          id: thread.id,
          number: thread.number,
          title: thread.title || 'Untitled',
          type: thread.type || 'post',
          category: thread.category || '无',
          isAnswered: Boolean(thread.is_answered),
          isPinned: Boolean(thread.is_pinned),
          text: `【帖子 #${thread.number}】${thread.title}\n(详情读取失败: ${error.message})`,
          links: [],
          sourceUrl: threadWebUrl(settings.edRegion, course.id, thread.id),
        });
      }
    }

    let markdown;
    let mode = 'summary';
    let structured = null;
    let aiUsage = null;
    if (!aiAvailable) {
      mode = 'listing';
      const threadSummaries = enrichThreadSummaries(records);
      markdown = renderStructuredMarkdown({
        courseName: label,
        threadSummaries,
        language: settings.summaryLanguage,
        aiAvailable: false,
      });
      structured = {
        threads: threadSummaries.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
        categorySummaries: {},
        overallSummary: '',
      };
    } else {
      onProgress({ stage: 'summarize', courseId: course.id, message: `${label}：AI 正在总结…` });
      try {
        const aiSummary = await summarizeCourse(
          settings.ai,
          settings.aiApiKey,
          label,
          records,
          settings.summaryLanguage,
        );
        const threadSummaries = enrichThreadSummaries(records, aiSummary);
        structured = {
          threads: threadSummaries.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
          categorySummaries: aiSummary.categorySummaries,
          overallSummary: aiSummary.overallSummary,
        };
        aiUsage = aiSummary.aiUsage || null;
        if (aiUsage) {
          totalUsage.inputTokens += aiUsage.inputTokens || 0;
          totalUsage.outputTokens += aiUsage.outputTokens || 0;
          totalUsage.requests += aiUsage.requests || 0;
        }
        markdown = renderStructuredMarkdown({
          courseName: label,
          threadSummaries,
          categorySummaries: aiSummary.categorySummaries,
          overallSummary: aiSummary.overallSummary,
          language: settings.summaryLanguage,
          aiAvailable: true,
        });
      } catch (error) {
        errors.push({ courseId: course.id, courseName: label, error: error.message });
        mode = 'listing';
        const threadSummaries = enrichThreadSummaries(records);
        structured = {
          threads: threadSummaries.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)),
          categorySummaries: {},
          overallSummary: '',
        };
        markdown = renderStructuredMarkdown({
          courseName: label,
          threadSummaries,
          language: settings.summaryLanguage,
          aiAvailable: false,
        });
      }
    }

    Object.assign(nextThreads, pendingSignatures);
    for (const threadSummary of structured.threads) {
      const record = records.find((item) => String(item.number) === String(threadSummary.number));
      if (!record) continue;
      threadSnapshots[`${course.id}:${record.id}`] = {
        lineHashes: textLineHashes(record.text),
        oneLine: threadSummary.oneLine,
        sourceLevel: threadSummary.sourceLevel,
        savedAt: new Date().toISOString(),
      };
    }
    const now = new Date();
    const id = `${now.toISOString().replace(/[:.]/g, '-')}-course-${course.id}`;
    digests.push({
      id,
      courseId: course.id,
      courseCode: course.code || '',
      courseName: course.name || '',
      title: label,
      createdAt: now.toISOString(),
      updatedThreads: changed.length,
      mode,
      summaryLanguage: settings.summaryLanguage,
      markdown,
      threadSummaries: structured.threads,
      categorySummaries: structured.categorySummaries,
      overallSummary: structured.overallSummary,
      aiUsage,
    });
    updatedThreads += changed.length;
  }

  const now = new Date();
  return {
    digests,
    newState: {
      ...state,
      threads: nextThreads,
      threadSnapshots,
      lastRun: now.toISOString(),
    },
    run: {
      id: now.toISOString().replace(/[:.]/g, '-'),
      createdAt: now.toISOString(),
      courseCount: courses.length,
      digestCount: digests.length,
      updatedThreads,
      errors,
      aiUsage: {
        ...totalUsage,
        providerId: settings.ai?.providerId || '',
        model: settings.ai?.model || '',
      },
    },
  };
}

module.exports = {
  runDigest,
  initializeBaseline,
  scanEdCourses,
  normalizeCourses,
  signature,
  enrichThreadSummaries,
  renderStructuredMarkdown,
  extractDelta,
  extractDeltaFromHashes,
  textLineHashes,
  SCAN_LIMIT,
};
