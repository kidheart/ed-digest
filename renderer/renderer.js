const $ = (id) => document.getElementById(id);

const I18N = {
  'zh-CN': {
    runNow: '立即检查更新', myCourses: '我的课程', settings: '设置', courseReports: '课程报告',
    syncReady: '已准备好同步', recentDigests: '更新记录', brandTagline: '课程更新，一眼看清',
    chooseCourse: '选择一门课程', readerEmptyTitle: '按课程查看更新', readerEmptyBody: '左侧选择课程，中间选择一次摘要。',
    welcomeTitle: '先按你的习惯设置语言', welcomeBody: '界面语言和摘要语言可以不同，之后随时能修改。',
    interfaceLanguage: '界面语言', summaryLanguage: '摘要语言', featureOne: '只读你选择的课程',
    featureTwo: '每门课独立归档', featureThree: '密钥只在本机加密保存',
    edTitle: '连接 Ed，然后选择课程', edBody: 'Ed Token 是让软件只读访问论坛的个人通行证。第一次使用需要先在 Ed 中生成一次。',
    tokenGuideTitle: '不知道 Ed Token 在哪里？一分钟即可完成',
    tokenStepOne: '登录平时使用的 Ed Discussion。',
    tokenStepTwo: '打开 API Tokens 设置页，点击创建新 Token。',
    tokenStepThree: '名称可以填写“Ed Digest”，复制生成的 Token 并粘贴到下方。',
    tokenSafety: 'Token 只保存在本机加密凭证库；可随时回到 Ed 设置页撤销。',
    openTokenPage: '打开 Ed Token 设置页 ↗',
    regionAuto: '无需选择区域，软件会自动识别 Australia/Malaysia、美国或欧洲实例。', scanCourses: '扫描课程', selectActive: '全选未归档（仍需确认）', clear: '清空', scanPrompt: '扫描后会在这里显示全部课程。',
    aiTitle: '连接摘要模型', aiBody: '选择服务商并粘贴 API Key 即可。模型和接口地址已替你配置好。',
    provider: '服务商', model: '模型', testModel: '验证连接', advancedSettings: '高级设置',
    scheduleTitle: '最后设置更新时间', scheduleBody: '自由选择每天自动检查的次数和时间。默认每天早晚各一次。',
    scheduleTimes: '自动检查时间', scheduleEnabled: '启用自动检查',
    scheduleAddTime: '添加时间点', scheduleRemoveTime: '删除',
    scheduleCustomHint: '可自由添加多个时间，例如 08:00、13:30、21:00。关闭自动检查后仅手动同步。',
    scheduleNeedTime: '启用自动检查时请至少添加一个时间点。',
    firstSync: '第一次同步',
    fromNow: '从现在开始', fromNowHint: '把现有帖子设为基线，只总结之后的新增和回复。',
    includeRecent: '导入近期内容', includeRecentHint: '首次运行会处理每门课最近的帖子，可能产生较多 API 费用。',
    localApiReady: '本地 API 与 MCP 已准备', localApiHint: '默认仅监听 127.0.0.1，外部工具需使用本地访问令牌。',
    allowLan: '允许同一局域网内的移动端连接（开发预览，正式版应使用 HTTPS 同步服务）',
    back: '上一步', next: '下一步', finish: '完成设置', saveSettings: '保存',
    settingsTitle: '设置', settingsKicker: 'SETTINGS',
    settingsLanguage: '语言', settingsCourses: 'Ed 与课程', settingsModel: '摘要模型', settingsSchedule: '更新与网络',
    settingsLanguageTitle: '语言', settingsLanguageBody: '分别调整界面语言和摘要语言。',
    settingsScheduleTitle: '更新与网络', settingsScheduleBody: '调整自动检查频率，以及是否允许局域网访问本地 API。',
    apiDescription: '供本机 Agent、自动化脚本和其他软件读取课程摘要或触发更新。',
    apiSecurity: '接口默认只监听本机。不要把访问令牌发送给其他人。', noReports: '这门课还没有摘要。新帖子或回复出现后会显示在这里。',
    updatedThreads: '个帖子更新', listing: '更新清单', summary: 'AI 摘要',
    overview: '概览', todayMustRead: '今日必看', todayHint: '未读变化 · 最长 7 天',
    ignoredThreads: '已忽略帖子', ignoredTitle: '已忽略的帖子',
    ignoredDescription: '这些帖子不会再被读取、总结或提醒。恢复后只跟踪之后的新变化。',
    actionCenter: '行动中心', actionHint: '截止日期与待办',
    knowledgeBase: '课程知识库', knowledgeHint: '搜索与提问',
    aiMissingBanner: '尚未配置摘要模型 API。抓取与更新清单仍可用；AI 摘要、行动项提取和“根据来源回答”需要先配置。',
    aiMissingAction: '去配置模型',
    aiMissingAsk: '根据来源回答需要先配置摘要模型 API。',
    aiOptionalHint: 'API Key 用于生成摘要与智能回答。可以稍后配置；未配置时仍会正常抓取帖子并生成更新清单。',
    feedback: '反馈问题',
    feedbackShort: '反馈',
    feedbackTitle: '反馈问题',
    feedbackDescription: '提交后会自动打包脱敏诊断信息，并在线上传。',
    feedbackNoteLabel: '问题描述（可选）',
    feedbackNotePlaceholder: '例如：点击行动项对号后界面卡住；大约在点击「立即检查更新」后出现。',
    feedbackHint: '提交时会自动打包脱敏诊断信息并在线上传。',
    feedbackPrivacy: '诊断包已去除 Token、API Key 与密码。',
    feedbackContactLabel: '备用联系',
    uploadFeedback: '提交反馈',
    feedbackPreparing: '正在生成诊断包…',
    feedbackUploading: '正在上传反馈…',
    feedbackReady: '诊断包已放到桌面。',
    feedbackUploaded: '反馈已提交，谢谢。',
    feedbackUploadMissing: '在线上传暂不可用，请通过备用邮箱联系。',
    feedbackFailed: '诊断包生成失败',
    feedbackUploadFailed: '上传失败',
    settingsAbout: '关于与反馈',
    aboutTitle: '关于与反馈',
    aboutBody: '版本、自动更新，以及在线反馈。',
    aboutInfoHeading: '应用信息',
    aboutUpdateHeading: '软件更新',
    aboutFeedbackHeading: '问题反馈',
    appVersion: '应用版本',
    feedbackEmailLabel: '反馈邮箱',
    updateStatusLabel: '升级状态',
    autoUpdateEnabled: '启动后自动检查更新（后台下载，不打断使用）',
    crashReportsOptIn: '允许在本机保存崩溃报告，便于反馈时一并打包（默认关闭）',
    checkUpdates: '检查更新',
    checkUpdatesShort: '更新',
    updateFeedMissing: '更新源尚未配置。请开发者在 src/endpoints.js 填写 UPDATE_FEED_URL。',
    updateRestart: '重启更新',
    updateReadyTitle: '新版本已就绪',
    updateDownloading: '正在下载更新',
    updateCurrent: '已是最新版本',
    updateDev: '开发模式，在线升级未启用',
    updateChecking: '正在检查更新…',
    updateAvailable: '发现新版本，正在后台下载',
    updateError: '检查更新失败',
  },
  en: {
    runNow: 'Check for updates', myCourses: 'My courses', settings: 'Settings', courseReports: 'Course reports',
    syncReady: 'Ready to sync', recentDigests: 'Recent digests', brandTagline: 'Course updates, at a glance',
    chooseCourse: 'Choose a course', readerEmptyTitle: 'Course-by-course updates', readerEmptyBody: 'Choose a course on the left, then select a digest.',
    welcomeTitle: 'Set the languages you prefer', welcomeBody: 'The interface and digest languages can be different and changed later.',
    interfaceLanguage: 'Interface language', summaryLanguage: 'Digest language', featureOne: 'Only track chosen courses',
    featureTwo: 'Separate archive per course', featureThree: 'Keys encrypted on this device',
    edTitle: 'Connect Ed and choose courses', edBody: 'An Ed Token is a personal pass that gives this app read-only forum access. Create it once in Ed before continuing.',
    tokenGuideTitle: 'Never used an Ed Token? It takes about one minute',
    tokenStepOne: 'Sign in to the Ed Discussion account you normally use.',
    tokenStepTwo: 'Open API Tokens settings and create a new token.',
    tokenStepThree: 'Name it “Ed Digest”, copy the generated token, and paste it below.',
    tokenSafety: 'The token is encrypted on this device and can be revoked from Ed settings at any time.',
    openTokenPage: 'Open Ed Token settings ↗',
    regionAuto: 'No region selection needed. Australia/Malaysia, US and Europe instances are detected automatically.', scanCourses: 'Scan courses', selectActive: 'Select non-archived (review)', clear: 'Clear', scanPrompt: 'All courses will appear here after scanning.',
    aiTitle: 'Connect a digest model', aiBody: 'Choose a provider and paste its API key. The model and endpoint are configured for you.',
    provider: 'Provider', model: 'Model', testModel: 'Verify connection', advancedSettings: 'Advanced settings',
    scheduleTitle: 'Choose update times', scheduleBody: 'Pick as many daily check times as you want. Morning and evening is the default.',
    scheduleTimes: 'Automatic check times', scheduleEnabled: 'Enable automatic checks',
    scheduleAddTime: 'Add a time', scheduleRemoveTime: 'Remove',
    scheduleCustomHint: 'Add any times you like, such as 08:00, 13:30 and 21:00. Turn automatic checks off for manual sync only.',
    scheduleNeedTime: 'Add at least one time when automatic checks are enabled.',
    firstSync: 'First sync',
    fromNow: 'Start from now', fromNowHint: 'Use existing posts as the baseline and only digest later changes.',
    includeRecent: 'Import recent content', includeRecentHint: 'The first run processes recent posts and may cost more.',
    localApiReady: 'Local API and MCP ready', localApiHint: 'Listens on 127.0.0.1 only; external tools need the local access token.',
    allowLan: 'Allow mobile access on this LAN (development preview; production should use HTTPS sync)',
    back: 'Back', next: 'Next', finish: 'Finish setup', saveSettings: 'Save',
    settingsTitle: 'Settings', settingsKicker: 'SETTINGS',
    settingsLanguage: 'Language', settingsCourses: 'Ed & courses', settingsModel: 'Digest model', settingsSchedule: 'Schedule & network',
    settingsLanguageTitle: 'Language', settingsLanguageBody: 'Change the interface and digest languages independently.',
    settingsScheduleTitle: 'Schedule & network', settingsScheduleBody: 'Adjust automatic checks and whether LAN clients may use the local API.',
    apiDescription: 'Lets local agents, automations, and other apps read digests or trigger an update.',
    apiSecurity: 'The API listens locally by default. Do not share the access token.', noReports: 'No digest for this course yet. New posts and replies will appear here.',
    updatedThreads: 'updated threads', listing: 'Update list', summary: 'AI summary',
    overview: 'Overview', todayMustRead: 'Must read today', todayHint: 'Unread changes · up to 7 days',
    ignoredThreads: 'Ignored threads', ignoredTitle: 'Ignored threads',
    ignoredDescription: 'These threads are no longer read, summarized, or surfaced. Restoring tracks future changes only.',
    actionCenter: 'Action center', actionHint: 'Deadlines and tasks',
    knowledgeBase: 'Course knowledge', knowledgeHint: 'Search and ask',
    aiMissingBanner: 'No digest model API is configured yet. Fetching and update lists still work; AI digests, action extraction and grounded answers need a model first.',
    aiMissingAction: 'Configure model',
    aiMissingAsk: 'Grounded answers need a digest model API first.',
    aiOptionalHint: 'The API key powers digests and grounded answers. You can add it later; without it the app still fetches posts and builds update lists.',
    feedback: 'Report a problem',
    feedbackShort: 'Feedback',
    feedbackTitle: 'Report a problem',
    feedbackDescription: 'Submit to package redacted diagnostics and upload them online.',
    feedbackNoteLabel: 'What happened (optional)',
    feedbackNotePlaceholder: 'Steps to reproduce, expected result, and what you saw instead.',
    feedbackHint: 'Submitting packages redacted diagnostics and uploads them online.',
    feedbackPrivacy: 'Tokens, API keys, and passwords are stripped.',
    feedbackContactLabel: 'Backup contact',
    uploadFeedback: 'Submit feedback',
    feedbackPreparing: 'Preparing diagnostics…',
    feedbackUploading: 'Uploading feedback…',
    feedbackReady: 'Diagnostics saved to your Desktop.',
    feedbackUploaded: 'Feedback submitted. Thank you.',
    feedbackUploadMissing: 'Online upload is unavailable. Please use the backup email.',
    feedbackFailed: 'Could not prepare diagnostics',
    feedbackUploadFailed: 'Upload failed',
    settingsAbout: 'About & feedback',
    aboutTitle: 'About & feedback',
    aboutBody: 'Version, automatic updates, and online feedback.',
    aboutInfoHeading: 'App info',
    aboutUpdateHeading: 'Software updates',
    aboutFeedbackHeading: 'Feedback',
    appVersion: 'App version',
    feedbackEmailLabel: 'Feedback email',
    updateStatusLabel: 'Update status',
    autoUpdateEnabled: 'Check for updates on launch (download in the background, never interrupt)',
    crashReportsOptIn: 'Keep crash reports on this device for feedback packages (off by default)',
    checkUpdates: 'Check for updates',
    checkUpdatesShort: 'Update',
    updateFeedMissing: 'Update feed is not configured. Set UPDATE_FEED_URL in src/endpoints.js.',
    updateRestart: 'Restart to update',
    updateReadyTitle: 'Update ready',
    updateDownloading: 'Downloading update',
    updateCurrent: 'You are up to date',
    updateDev: 'Dev build — auto-update disabled',
    updateChecking: 'Checking for updates…',
    updateAvailable: 'Update found — downloading in the background',
    updateError: 'Update check failed',
  },
};

let appInfoCache = null;
let lastDiagnosticsPath = '';
let updateStatusCache = { state: 'idle' };

let settings;
let providers = [];
let scannedCourses = [];
let detectedEdRegion = 'au';
let wizardStep = 1;
let editing = false;
let providerTested = false;
let currentCourseId = null;
let currentView = 'today';
let viewGen = 0;
let digestGen = 0;
let todayItems = [];
let todayFilter = 'must';
let attention = { threads: {}, courseRules: {}, lastViewedAt: null };
let currentDigestId = null;
let currentDigestButton = null;
let actionItems = [];
let actionFilter = 'pending';
let knowledgeCourseId = null;
let knowledgeQuery = '';
let lastRun = null;

function beginView(name) {
  currentView = name;
  return ++viewGen;
}

function isViewCurrent(gen, name) {
  return gen === viewGen && currentView === name;
}

function t(key) {
  const locale = settings?.interfaceLanguage || 'zh-CN';
  return I18N[locale]?.[key] || I18N.en[key] || key;
}

function hasAiConfigured(source = settings) {
  const provider = providers.find((item) => item.id === (source?.ai?.providerId || 'deepseek')) || providers[0];
  return Boolean(source?.aiApiKey) || Boolean(provider?.apiKeyOptional);
}

function openAiSettings() {
  openWizard(true).then(() => {
    wizardStep = 3;
    showWizardStep();
  });
}

function applyLocale() {
  document.documentElement.lang = settings.interfaceLanguage || 'zh-CN';
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  if (editing) $('wizard-next').textContent = t('saveSettings');
  else $('wizard-next').textContent = wizardStep === 4 ? t('finish') : t('next');
}

function esc(value = '') {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function inline(value) {
  return value
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}

function mdToHtml(markdown = '') {
  const out = [];
  let list = null;
  let quote = false;
  const close = () => {
    if (list) { out.push(`</${list}>`); list = null; }
    if (quote) { out.push('</blockquote>'); quote = false; }
  };
  for (const raw of markdown.split('\n')) {
    const line = esc(raw);
    const heading = line.match(/^(#{1,4})\s+(.*)/);
    if (heading) { close(); out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`); continue; }
    if (/^\s*---+\s*$/.test(line)) { close(); out.push('<hr>'); continue; }
    const bullet = line.match(/^\s*[-*]\s+(.*)/);
    const ordered = line.match(/^\s*\d+\.\s+(.*)/);
    if (bullet || ordered) {
      const type = ordered ? 'ol' : 'ul';
      if (quote) { out.push('</blockquote>'); quote = false; }
      if (list !== type) { if (list) out.push(`</${list}>`); out.push(`<${type}>`); list = type; }
      out.push(`<li>${inline((bullet || ordered)[1])}</li>`);
      continue;
    }
    const q = line.match(/^>\s?(.*)/);
    if (q) {
      if (list) { out.push(`</${list}>`); list = null; }
      if (!quote) { out.push('<blockquote>'); quote = true; }
      out.push(`<p>${inline(q[1])}</p>`);
      continue;
    }
    if (!line.trim()) { close(); continue; }
    close();
    out.push(`<p>${inline(line)}</p>`);
  }
  close();
  return out.join('\n');
}

function categoryLabels() {
  if ((settings?.interfaceLanguage || 'zh-CN') === 'en') {
    return {
      announcement: 'Announcements',
      assessment: 'Assessments',
      qa: 'Q&A',
      unresolved: 'Unresolved',
      resources: 'Resources',
      other: 'Other',
    };
  }
  return {
    announcement: '重要公告',
    assessment: '作业与考试',
    qa: '问题与答案',
    unresolved: '尚未解决',
    resources: '资料与链接',
    other: '其他信息',
  };
}

function safeLink(url, label = url) {
  if (!/^https?:\/\//i.test(String(url || ''))) return '';
  return `<a href="${esc(url)}" target="_blank" rel="noreferrer">${esc(label)}</a>`;
}

function linkMetadata(rawUrl, isSource = false) {
  try {
    const url = new URL(rawUrl);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    const host = url.hostname.replace(/^www\./i, '');
    const lowerHost = host.toLowerCase();
    const pathname = decodeURIComponent(url.pathname);
    const filename = pathname.split('/').filter(Boolean).at(-1) || '';
    const extension = filename.includes('.') ? filename.split('.').at(-1).toUpperCase() : '';
    const isEnglish = settings?.interfaceLanguage === 'en';

    if (isSource) {
      return {
        title: isEnglish ? 'Original Ed thread' : 'Ed 原帖',
        detail: isEnglish ? 'Open the complete discussion' : '查看完整问题、回答和评论',
        kind: 'ED',
      };
    }

    const known = [
      [/identity\.monash\.edu$/i, isEnglish ? 'Monash account settings' : 'Monash 账户设置', 'MON'],
      [/moodle/i, isEnglish ? 'Moodle course resource' : 'Moodle 课程资源', 'LMS'],
      [/colab\.research\.google\.com$/i, isEnglish ? 'Google Colab notebook' : 'Google Colab 笔记本', 'COL'],
      [/docs\.google\.com$/i, isEnglish ? 'Google document' : 'Google 文档', 'DOC'],
      [/drive\.google\.com$/i, isEnglish ? 'Google Drive file' : 'Google Drive 文件', 'DRV'],
      [/github\.com$/i, isEnglish ? 'GitHub resource' : 'GitHub 资源', 'GIT'],
      [/(youtube\.com|youtu\.be)$/i, isEnglish ? 'YouTube video' : 'YouTube 视频', 'VID'],
      [/zoom\.us$/i, isEnglish ? 'Zoom meeting' : 'Zoom 会议', 'VID'],
    ];
    const match = known.find(([pattern]) => pattern.test(lowerHost));
    if (match) return { title: match[1], detail: host, kind: match[2] };

    const documentKinds = {
      PDF: [isEnglish ? 'PDF document' : 'PDF 文档', 'PDF'],
      DOC: [isEnglish ? 'Word document' : 'Word 文档', 'DOC'],
      DOCX: [isEnglish ? 'Word document' : 'Word 文档', 'DOC'],
      PPT: [isEnglish ? 'Presentation' : '演示文稿', 'PPT'],
      PPTX: [isEnglish ? 'Presentation' : '演示文稿', 'PPT'],
      XLS: [isEnglish ? 'Spreadsheet' : '电子表格', 'XLS'],
      XLSX: [isEnglish ? 'Spreadsheet' : '电子表格', 'XLS'],
      ZIP: [isEnglish ? 'Download archive' : '压缩文件', 'ZIP'],
    };
    if (documentKinds[extension]) {
      return {
        title: filename || documentKinds[extension][0],
        detail: `${documentKinds[extension][0]} · ${host}`,
        kind: documentKinds[extension][1],
      };
    }

    return {
      title: filename && filename.length <= 54 ? filename : host,
      detail: filename && filename.length <= 54 ? host : (isEnglish ? 'Web resource' : '网页资源'),
      kind: 'WEB',
    };
  } catch {
    return null;
  }
}

function threadResourcesHtml(thread = {}) {
  const candidates = [
    { url: thread.sourceUrl, isSource: true },
    ...(thread.links || []).map((url) => ({ url, isSource: false })),
  ];
  const seen = new Set();
  const resources = candidates.filter(({ url }) => {
    const normalized = String(url || '').trim();
    if (!/^https?:\/\//i.test(normalized) || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  }).map((resource) => ({ ...resource, metadata: linkMetadata(resource.url, resource.isSource) }))
    .filter((resource) => resource.metadata);
  if (!resources.length) return '';
  const isEnglish = settings.interfaceLanguage === 'en';
  return `
    <section class="thread-resources" aria-label="${isEnglish ? 'Related links' : '相关链接'}">
      <div class="resource-heading">
        <b>${isEnglish ? 'Related links' : '相关链接'}</b>
        <small>${isEnglish ? 'Opens in your default browser' : '点击后使用默认浏览器打开'}</small>
      </div>
      <div class="resource-list">
        ${resources.map(({ url, isSource, metadata }) => `
          <a class="resource-link ${isSource ? 'resource-source' : ''}" href="${esc(url)}" target="_blank" rel="noreferrer" title="${esc(url)}">
            <span class="resource-kind">${esc(metadata.kind)}</span>
            <span class="resource-copy">
              <b>${esc(metadata.title)}</b>
              <small>${esc(metadata.detail)}</small>
            </span>
            <span class="resource-open" aria-hidden="true">↗</span>
          </a>`).join('')}
      </div>
    </section>`;
}

const PRIORITY_ORDER = { urgent: 0, important: 1, normal: 2, low: 3 };

function priorityForThread(thread = {}) {
  if (Object.hasOwn(PRIORITY_ORDER, thread.priority)) return thread.priority;
  const text = `${thread.title || ''} ${thread.oneLine || ''}`;
  if (/\bwelcome(?:\s+to)?\b|自我介绍|欢迎(来到|加入|参加)?/i.test(text)) return 'low';
  if (/\b(due|deadline|exam|quiz|test)\b.{0,40}\b(today|tomorrow|tonight)\b|今天|明天|今晚/i.test(text)) return 'urgent';
  if (thread.isPinned || ['assessment', 'announcement'].includes(thread.category)) return 'important';
  return 'normal';
}

function priorityLabels() {
  return settings.interfaceLanguage === 'en'
    ? { urgent: 'Urgent', important: 'Important', normal: 'Useful', low: 'Low priority' }
    : { urgent: '紧急', important: '重要', normal: '有用更新', low: '低优先级' };
}

function threadKey(courseId, thread) {
  return `${courseId}:${thread.id}`;
}

function ignoredKeys() {
  return new Set((settings.ignoredThreads || []).map((item) => item.key));
}

function threadAttentionState(courseId, threadId) {
  return attention.threads?.[`${courseId}:${threadId}`] || {};
}

function decorateThread(thread, courseId) {
  const state = threadAttentionState(courseId, thread.id);
  const courseRule = attention.courseRules?.[String(courseId)] || {};
  let priority = state.priorityOverride || courseRule.categoryPriorities?.[thread.category] || priorityForThread(thread);
  const text = `${thread.title || ''}\n${thread.oneLine || ''}`.toLowerCase();
  for (const rule of courseRule.keywordRules || []) {
    if (rule?.keyword && text.includes(String(rule.keyword).toLowerCase())) priority = rule.priority || priority;
  }
  const snoozedUntil = state.snoozedUntil ? new Date(state.snoozedUntil) : null;
  return {
    ...thread,
    priority,
    attention: {
      ...state,
      isRead: Boolean(state.readAt),
      isBookmarked: Boolean(state.bookmarked),
      isSnoozed: Boolean(snoozedUntil && snoozedUntil > new Date()),
    },
  };
}

function sourceLabels() {
  return settings.interfaceLanguage === 'en'
    ? { staff: 'Staff confirmed', accepted: 'Accepted answer', peer: 'Peer experience', unresolved: 'Unresolved', mixed: 'Mixed sources', legacy: 'Source not recorded' }
    : { staff: '教学人员确认', accepted: '已采纳答案', peer: '学生经验', unresolved: '尚无可靠答案', mixed: '多来源综合', legacy: '旧摘要未记录来源等级' };
}

function evidenceHtml(thread) {
  const evidence = thread.evidence || [];
  const sourceLevel = thread.sourceLevel || 'legacy';
  const label = sourceLabels()[sourceLevel] || sourceLabels().legacy;
  return `
    <details class="evidence-panel">
      <summary><span class="source-chip source-${esc(sourceLevel)}">${esc(label)}</span><span>${settings.interfaceLanguage === 'en' ? 'View evidence' : '查看依据'}</span></summary>
      ${evidence.length
        ? evidence.map((item) => `<blockquote><p>${esc(item.quote)}</p><small>${esc(item.authorRole || 'unknown')}</small></blockquote>`).join('')
        : `<p class="evidence-empty">${settings.interfaceLanguage === 'en' ? 'No exact quote was captured for this older digest.' : '这条旧摘要没有保存可核验引文；可打开原帖确认。'}</p>`}
    </details>`;
}

function actionCheckHtml(isDone, key, actionId) {
  return `<button type="button" class="action-check ${isDone ? 'is-checked' : ''}" data-key="${esc(key)}" data-action-id="${esc(actionId)}" aria-pressed="${isDone ? 'true' : 'false'}" aria-label="${isDone ? 'Restore' : 'Complete'}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.2 6.6 11.2 12.5 4.8"/></svg></button>`;
}

function actionCardsHtml(thread, digest) {
  const state = threadAttentionState(digest.courseId, thread.id);
  const completed = new Set((state.completedActions || []).map(String));
  if (!(thread.actions || []).length) return '';
  return `
    <div class="inline-actions">
      <b>${settings.interfaceLanguage === 'en' ? 'Actions' : '行动项'}</b>
      ${(thread.actions || []).map((action) => {
        const isDone = completed.has(String(action.id));
        const encoded = encodeActionAttr(action);
        return `
          <div class="inline-action ${isDone ? 'completed' : ''}">
            ${actionCheckHtml(isDone, threadKey(digest.courseId, thread), action.id)}
            <div><strong>${esc(action.title)}</strong>${action.details ? `<small>${esc(action.details)}</small>` : ''}${action.dueAt ? `<time>${esc(action.dueAt)}</time>` : ''}</div>
            ${action.dueAt ? `<button type="button" class="calendar-action" data-action="${encoded}" data-course-id="${esc(digest.courseId)}" data-course-code="${esc(digest.courseCode || '')}" data-course-name="${esc(digest.courseName || '')}" data-thread-id="${esc(thread.id)}" data-source-url="${esc(thread.sourceUrl || '')}">${settings.interfaceLanguage === 'en' ? 'Calendar' : '加入日历'}</button>` : ''}
          </div>`;
      }).join('')}
    </div>`;
}

function threadControlsHtml(thread, digest) {
  if (!thread.id || digest.courseId == null) return '';
  const state = threadAttentionState(digest.courseId, thread.id);
  const key = threadKey(digest.courseId, thread);
  const isEnglish = settings.interfaceLanguage === 'en';
  const options = priorityLabels();
  const current = state.priorityOverride || '';
  const snooze = state.snoozedUntil && new Date(state.snoozedUntil) > new Date() ? 'active' : '';
  return `
    <details class="thread-controls">
      <summary>${isEnglish ? 'Manage' : '管理关注方式'}</summary>
      <div class="thread-control-grid">
        <button class="attention-toggle" data-key="${esc(key)}" data-kind="read">${state.readAt ? (isEnglish ? 'Mark unread' : '标为未读') : (isEnglish ? 'Mark read' : '标为已读')}</button>
        <button class="attention-toggle ${state.bookmarked ? 'active' : ''}" data-key="${esc(key)}" data-kind="bookmark">${state.bookmarked ? (isEnglish ? 'Saved' : '已收藏') : (isEnglish ? 'Save' : '收藏')}</button>
        <button class="attention-toggle ${snooze}" data-key="${esc(key)}" data-kind="snooze">${snooze ? (isEnglish ? 'Snoozed' : '已稍后处理') : (isEnglish ? 'Snooze 7 days' : '稍后 7 天')}</button>
        <label><span>${isEnglish ? 'Priority' : '优先级'}</span>
          <select class="priority-override" data-key="${esc(key)}" data-course-id="${esc(digest.courseId)}" data-category="${esc(thread.category || 'other')}">
            <option value="" ${!current ? 'selected' : ''}>${isEnglish ? 'Automatic' : '自动判断'}</option>
            ${Object.entries(options).map(([value, label]) => `<option value="${value}" ${current === value ? 'selected' : ''}>${esc(label)}</option>`).join('')}
          </select>
        </label>
        <label><span>${isEnglish ? 'Notify' : '提醒方式'}</span>
          <select class="notify-mode" data-key="${esc(key)}">
            <option value="all" ${(state.notifyMode || 'all') === 'all' ? 'selected' : ''}>${isEnglish ? 'All changes' : '所有变化'}</option>
            <option value="staff-only" ${state.notifyMode === 'staff-only' ? 'selected' : ''}>${isEnglish ? 'Staff replies only' : '仅教学人员回复'}</option>
            <option value="answer-change" ${state.notifyMode === 'answer-change' ? 'selected' : ''}>${isEnglish ? 'Answer changes only' : '仅答案变化'}</option>
          </select>
        </label>
        <button class="apply-category-rule" data-course-id="${esc(digest.courseId)}" data-category="${esc(thread.category || 'other')}" data-priority="${esc(thread.priority)}" data-key="${esc(key)}">${isEnglish ? 'Use for this course category' : '本课程同类帖子沿用'}</button>
      </div>
    </details>`;
}

function ignoreActionHtml(thread, digest) {
  if (!thread.id || digest.courseId == null) return '';
  const key = threadKey(digest.courseId, thread);
  const ignored = ignoredKeys().has(key);
  const label = settings.interfaceLanguage === 'en'
    ? (ignored ? 'Ignored' : 'Mute')
    : (ignored ? '已忽略' : '忽略');
  return `<button type="button" class="ignore-thread-btn ${ignored ? 'is-ignored' : ''}"
    data-key="${esc(key)}"
    data-course-id="${esc(digest.courseId)}"
    data-thread-id="${esc(thread.id)}"
    data-number="${esc(thread.number)}"
    data-title="${esc(thread.title)}"
    data-course-code="${esc(digest.courseCode || '')}"
    data-course-name="${esc(digest.courseName || digest.title || '')}"
    ${ignored ? 'disabled' : ''}>${esc(label)}</button>`;
}

function threadCardChromeHtml(thread, digest, { showCourse = false } = {}) {
  const labels = categoryLabels();
  const priorities = priorityLabels();
  const priority = priorityForThread(thread);
  const isEnglish = settings.interfaceLanguage === 'en';
  const category = labels[thread.category] || labels.other;
  return `
    <div class="thread-card-top">
      <div class="thread-card-meta">
        <span class="priority-chip priority-${esc(priority)}">${esc(priorities[priority])}</span>
        ${showCourse ? `<span class="course-chip">${esc(digest.courseCode || digest.courseName || digest.title)}</span>` : ''}
        <span class="thread-number">#${esc(thread.number)}</span>
        <span class="thread-meta-sep">·</span>
        <span class="category-chip category-${esc(thread.category || 'other')}">${esc(category)}</span>
        ${thread.attention?.isBookmarked ? `<span class="meta-chip saved-chip">${isEnglish ? 'Saved' : '已收藏'}</span>` : ''}
      </div>
      <div class="thread-card-actions">
        ${ignoreActionHtml(thread, digest)}
      </div>
    </div>`;
}

function emptyReaderHtml() {
  return `
    <div class="reader-empty">
      <div class="empty-icon" aria-hidden="true">
        <span></span>
        <svg viewBox="0 0 24 24"><path d="M7.5 7.5h9M7.5 12h6M7.5 16.5h8"/><path d="M5 3.5h14A1.5 1.5 0 0 1 20.5 5v14A1.5 1.5 0 0 1 19 20.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5Z"/></svg>
      </div>
      <h1>${esc(t('readerEmptyTitle'))}</h1>
      <p>${esc(t('readerEmptyBody'))}</p>
    </div>`;
}

function courseGlyph(course) {
  const source = String(course.code || course.name || 'ED')
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase();
  return source.slice(0, 3) || 'ED';
}

function reportDateParts(value) {
  const date = new Date(value);
  const locale = settings.interfaceLanguage || 'zh-CN';
  return {
    day: new Intl.DateTimeFormat(locale, { day: '2-digit' }).format(date),
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(date),
    time: new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date),
  };
}

function renderStructuredDigest(digest) {
  const labels = categoryLabels();
  const isEnglish = settings.interfaceLanguage === 'en';
  const threads = (digest.threadSummaries || []).map((thread) => decorateThread(thread, digest.courseId));
  const threadCards = threads.map((thread) => `
    <article class="thread-summary-card priority-border-${esc(priorityForThread(thread))}${thread.attention?.isRead ? ' is-read' : ''}">
      ${threadCardChromeHtml(thread, digest)}
      <h3>${esc(thread.title)}</h3>
      <p class="one-line">${esc(thread.oneLine)}</p>
      ${thread.changeSummary ? `<div class="change-summary"><b>${isEnglish ? 'What changed' : '本次变化'}</b><p>${esc(thread.changeSummary)}</p></div>` : ''}
      ${thread.priorityReason ? `<p class="priority-reason">${esc(thread.priorityReason)}</p>` : ''}
      ${thread.details?.length ? `
        <div class="thread-details">
          <b>${isEnglish ? 'Key details' : '关键信息'}</b>
          <ul>${thread.details.map((detail) => `<li>${esc(detail)}</li>`).join('')}</ul>
        </div>` : ''}
      ${threadResourcesHtml(thread)}
      ${actionCardsHtml(thread, digest)}
      ${evidenceHtml(thread)}
      ${threadControlsHtml(thread, digest)}
    </article>
  `).join('');

  const modules = Object.entries(labels).map(([category, label]) => {
    const members = threads.filter((thread) => thread.category === category);
    const summary = digest.categorySummaries?.[category];
    if (!members.length && !summary) return '';
    return `
      <article class="module-card">
        <div><span class="category-chip category-${esc(category)}">${esc(label)}</span><small>${members.map((item) => `#${esc(item.number)}`).join(' · ')}</small></div>
        ${summary ? `<p>${esc(summary)}</p>` : ''}
      </article>`;
  }).join('');

  return `
    <article class="digest-view">
      <header class="digest-hero">
        <div class="eyebrow">${isEnglish ? 'COURSE DIGEST' : '课程摘要'}</div>
        <h1>${esc(digest.title || digest.courseName)}</h1>
        <p>${new Date(digest.createdAt).toLocaleString(settings.interfaceLanguage, { hour12: false })} · ${threads.length} ${isEnglish ? 'updated threads' : '个帖子更新'}</p>
      </header>
      <section class="digest-section">
        <div class="section-heading"><h2>${isEnglish ? 'One-line digest for every thread' : '逐帖一句话摘要'}</h2></div>
        <div class="thread-card-list">${threadCards}</div>
      </section>
      <section class="digest-section">
        <div class="section-heading"><h2>${isEnglish ? 'Topic modules' : '分类专题'}</h2></div>
        <div class="module-grid">${modules}</div>
      </section>
      <section class="digest-section overall-section">
        <div class="section-heading"><h2>${isEnglish ? 'Overall course summary' : '课程更新总览'}</h2></div>
        <p>${esc(digest.overallSummary || threads.map((thread) => thread.oneLine).join(' '))}</p>
      </section>
    </article>`;
}

function todayCardHtml(item) {
  const digest = item.digest || item;
  const thread = decorateThread(item.thread, digest.courseId);
  const priority = priorityForThread(thread);
  const isEnglish = settings.interfaceLanguage === 'en';
  return `
    <article class="thread-summary-card today-card priority-border-${esc(priority)}${thread.attention?.isRead ? ' is-read' : ''}">
      ${threadCardChromeHtml(thread, digest, { showCourse: true })}
      <h3>${esc(thread.title)}</h3>
      <p class="one-line">${esc(thread.oneLine)}</p>
      ${thread.changeSummary ? `<div class="change-summary"><b>${isEnglish ? 'What changed' : '本次变化'}</b><p>${esc(thread.changeSummary)}</p></div>` : ''}
      ${thread.priorityReason ? `<p class="priority-reason">${esc(thread.priorityReason)}</p>` : ''}
      ${thread.details?.length ? `
        <div class="thread-details">
          <b>${isEnglish ? 'Key details' : '关键信息'}</b>
          <ul>${thread.details.map((detail) => `<li>${esc(detail)}</li>`).join('')}</ul>
        </div>` : ''}
      ${threadResourcesHtml(thread)}
      ${actionCardsHtml(thread, digest)}
      ${evidenceHtml(thread)}
      ${threadControlsHtml(thread, digest)}
    </article>`;
}

function knowledgeResultHtml(item) {
  const isEnglish = settings.interfaceLanguage === 'en';
  const fieldLabels = isEnglish
    ? { title: 'title', oneLine: 'summary', changeSummary: 'latest change', actions: 'action', details: 'details', evidence: 'source quote' }
    : { title: '标题', oneLine: '一句话摘要', changeSummary: '本次变化', actions: '行动项', details: '关键信息', evidence: '原文证据' };
  const fields = (item.matchedFields || []).map((field) => fieldLabels[field] || field);
  const reason = isEnglish
    ? `Matched ${fields.join(', ') || 'course content'}`
    : `匹配于${fields.join('、') || '课程内容'}`;
  return `
    <div class="knowledge-result">
      <div class="search-match">
        <div><span>${isEnglish ? 'WHY THIS RESULT' : '匹配依据'}</span><b>${esc(reason)}</b></div>
        ${item.bestSnippet ? `<p>${esc(item.bestSnippet)}</p>` : ''}
      </div>
      ${todayCardHtml(item)}
    </div>`;
}

function todaySelection() {
  if (todayFilter === 'must') return todayItems.filter((item) => !item.thread.attention?.isRead && ['urgent', 'important'].includes(priorityForThread(item.thread)));
  if (todayFilter === 'useful') return todayItems.filter((item) => !item.thread.attention?.isRead && priorityForThread(item.thread) === 'normal');
  if (todayFilter === 'saved') return todayItems.filter((item) => item.thread.attention?.isBookmarked);
  if (todayFilter === 'read') return todayItems.filter((item) => item.thread.attention?.isRead);
  return todayItems.filter((item) => !item.thread.attention?.isRead && priorityForThread(item.thread) === 'low');
}

function renderTodayReader(preserveReaderScroll = false) {
  const isEnglish = settings.interfaceLanguage === 'en';
  const scrollTop = preserveReaderScroll ? $('reader').scrollTop : 0;
  const selection = todaySelection();
  const count = (priority) => todayItems.filter((item) => !item.thread.attention?.isRead && priorityForThread(item.thread) === priority).length;
  const heading = todayFilter === 'must'
    ? (isEnglish ? 'Must read today' : '今日必看')
      : todayFilter === 'useful'
        ? (isEnglish ? 'Useful updates' : '有用更新')
        : todayFilter === 'saved'
          ? (isEnglish ? 'Saved threads' : '收藏的帖子')
          : todayFilter === 'read'
            ? (isEnglish ? 'Read updates' : '已读更新')
            : (isEnglish ? 'Low-priority updates' : '低优先级更新');
  const empty = todayFilter === 'must'
    ? (isEnglish ? 'Nothing urgent needs your attention right now.' : '目前没有需要你立即处理的重要更新。')
    : (isEnglish ? 'No updates in this group.' : '这一组暂时没有更新。');
  const usage = lastRun?.aiUsage || {};
  const notificationMode = attention.notificationPolicy?.urgent === false
    ? 'off'
    : attention.notificationPolicy?.important
      ? 'important'
      : 'urgent';

  $('reader').innerHTML = `
    <article class="digest-view today-view">
      <header class="digest-hero today-hero">
        <div class="eyebrow">${isEnglish ? 'CROSS-COURSE FOCUS' : '跨课程重点'}</div>
        <h1>${esc(heading)}</h1>
        <p>${isEnglish ? 'Unread updates since your last visit, ranked by how much attention they need.' : '汇总自上次查看以来的未读变化，按需要关注的程度排序。'}</p>
        <div class="today-hero-toolbar">
          <div class="priority-overview" aria-label="${isEnglish ? 'Unread counts' : '未读统计'}">
            <span><b>${count('urgent')}</b>${isEnglish ? 'Urgent' : '紧急'}</span>
            <span><b>${count('important')}</b>${isEnglish ? 'Important' : '重要'}</span>
            <span><b>${count('normal')}</b>${isEnglish ? 'Useful' : '有用'}</span>
            <span class="quiet"><b>${count('low')}</b>${isEnglish ? 'Low' : '较低'}</span>
          </div>
          ${selection.length ? `<button type="button" id="mark-visible-read" class="mark-read-button">${isEnglish ? 'Mark group read' : '本组标为已读'}</button>` : ''}
        </div>
        ${!hasAiConfigured() ? `
          <div class="ai-missing-banner">
            <div>
              <b>${isEnglish ? 'Digest model not configured' : '尚未配置摘要模型'}</b>
              <p>${esc(t('aiMissingBanner'))}</p>
            </div>
            <button type="button" id="configure-ai-button" class="secondary">${esc(t('aiMissingAction'))}</button>
          </div>` : ''}
        <details class="today-system-panel">
          <summary>${isEnglish ? 'Sync status & notifications' : '同步状态与通知'}</summary>
          <div class="run-health">
            <div><span>${isEnglish ? 'Last sync' : '上次同步'}</span><b>${lastRun?.createdAt ? new Date(lastRun.createdAt).toLocaleString(settings.interfaceLanguage, { hour12: false }) : (isEnglish ? 'Not yet' : '尚未运行')}</b></div>
            <div><span>${isEnglish ? 'Digest model' : '摘要模型'}</span><b class="${hasAiConfigured() ? 'health-ok' : 'health-warning'}">${hasAiConfigured()
              ? `${Number(usage.inputTokens || 0) + Number(usage.outputTokens || 0)} tokens · ${usage.requests || 0} req`
              : (isEnglish ? 'Not configured' : '未配置')}</b></div>
            <div><span>${isEnglish ? 'Health' : '运行状态'}</span><b class="${lastRun?.errors?.length ? 'health-warning' : 'health-ok'}">${lastRun?.errors?.length ? `${lastRun.errors.length} ${isEnglish ? 'errors' : '项错误'}` : (isEnglish ? 'All checks passed' : '全部检查正常')}</b></div>
            <label><span>${isEnglish ? 'Desktop notifications' : '桌面通知'}</span>
              <select id="notification-mode">
                <option value="urgent" ${notificationMode === 'urgent' ? 'selected' : ''}>${isEnglish ? 'Urgent only' : '仅紧急'}</option>
                <option value="important" ${notificationMode === 'important' ? 'selected' : ''}>${isEnglish ? 'Urgent + important' : '紧急与重要'}</option>
                <option value="off" ${notificationMode === 'off' ? 'selected' : ''}>${isEnglish ? 'Off' : '关闭'}</option>
              </select>
            </label>
          </div>
        </details>
      </header>
      <section class="digest-section">
        ${selection.length
          ? `<div class="thread-card-list">${selection.map(todayCardHtml).join('')}</div>`
          : `<div class="today-calm"><span>✓</span><h2>${esc(empty)}</h2><p>${isEnglish ? 'You can review useful or low-priority updates from the middle column.' : '仍可在中栏查看有用更新或低优先级内容。'}</p></div>`}
      </section>
    </article>`;
  bindThreadActions($('reader'));
  if ($('configure-ai-button')) $('configure-ai-button').onclick = () => openAiSettings();
  if ($('mark-visible-read')) {
    $('mark-visible-read').onclick = async () => {
      const keys = selection.map((item) => item.key || threadKey((item.digest || item).courseId, item.thread));
      const result = await window.api.markFeedViewed(keys);
      if (result.ok) {
        attention = result.attention;
        await openToday();
      }
    };
  }
  const notificationSelect = $('notification-mode');
  if (notificationSelect) {
    notificationSelect.onchange = async () => {
      const mode = notificationSelect.value;
      const result = await window.api.updateNotificationPolicy({
        urgent: mode !== 'off',
        important: mode === 'important',
      });
      if (result.ok) attention.notificationPolicy = result.policy;
    };
  }
  if (!preserveReaderScroll) {
    $('reader').scrollTop = 0;
    requestAnimationFrame(() => { $('reader').scrollTop = 0; });
  } else {
    $('reader').scrollTop = scrollTop;
    requestAnimationFrame(() => { $('reader').scrollTop = scrollTop; });
  }
}

function renderTodayFilters() {
  const isEnglish = settings.interfaceLanguage === 'en';
  const groups = [
    { id: 'must', label: isEnglish ? 'Must read' : '必看', hint: isEnglish ? 'Urgent and important' : '紧急与重要', priorities: ['urgent', 'important'] },
    { id: 'useful', label: isEnglish ? 'Useful updates' : '有用更新', hint: isEnglish ? 'Q&A and resources' : '问答、资料与经验', priorities: ['normal'] },
    { id: 'saved', label: isEnglish ? 'Saved' : '已收藏', hint: isEnglish ? 'Your saved threads' : '稍后反复查看', priorities: [] },
    { id: 'low', label: isEnglish ? 'Low priority' : '低优先级', hint: isEnglish ? 'Welcome and social posts' : '欢迎、介绍与社交内容', priorities: ['low'] },
    { id: 'read', label: isEnglish ? 'Read' : '已读', hint: isEnglish ? 'Reviewed updates' : '已经处理过的内容', priorities: [] },
  ];
  $('report-list').innerHTML = groups.map((group) => {
    const count = group.id === 'saved'
      ? todayItems.filter((item) => item.thread.attention?.isBookmarked).length
      : group.id === 'read'
        ? todayItems.filter((item) => item.thread.attention?.isRead).length
        : todayItems.filter((item) => !item.thread.attention?.isRead && group.priorities.includes(priorityForThread(item.thread))).length;
    return `
      <button class="report-item priority-filter ${todayFilter === group.id ? 'active' : ''}" data-filter="${group.id}">
        <span class="priority-filter-dot priority-${group.priorities[0]}"></span>
        <span class="report-copy"><b>${esc(group.label)}</b><time>${esc(group.hint)}</time></span>
        <span class="report-total-badge">${count}</span>
      </button>`;
  }).join('');
  document.querySelectorAll('.priority-filter').forEach((button) => {
    button.onclick = () => {
      todayFilter = button.dataset.filter;
      renderTodayFilters();
      renderTodayReader();
    };
  });
}

async function openToday(options = {}) {
  const preserveReaderScroll = Boolean(options.preserveReaderScroll);
  const gen = beginView('today');
  currentCourseId = null;
  setOverviewActive('btn-today');
  document.querySelectorAll('.course-nav').forEach((button) => button.classList.remove('active'));
  $('active-course-title').textContent = settings.interfaceLanguage === 'en' ? 'Must read today' : '今日必看';
  $('active-course-meta').textContent = settings.interfaceLanguage === 'en'
    ? 'Unread since last visit · up to 7 days'
    : '自上次查看以来 · 最长回看 7 天';

  const feed = await window.api.getPriorityFeed(168);
  if (!isViewCurrent(gen, 'today')) return;
  attention = await window.api.getAttention();
  if (!isViewCurrent(gen, 'today')) return;
  lastRun = await window.api.getLastRun();
  if (!isViewCurrent(gen, 'today')) return;
  todayItems = (feed.items || []).map((item) => ({
    ...item,
    thread: decorateThread(item.thread, item.courseId),
  }));
  $('today-count').textContent = todayItems.filter((item) =>
    !item.thread.attention?.isRead && ['urgent', 'important'].includes(priorityForThread(item.thread))).length;
  $('report-total').innerHTML = `<span class="report-total-badge">${todayItems.length}</span>`;
  renderTodayFilters();
  renderTodayReader(preserveReaderScroll);
}

function setOverviewActive(id = '') {
  ['btn-today', 'btn-actions', 'btn-knowledge'].forEach((buttonId) => {
    $(buttonId).classList.toggle('active', buttonId === id);
  });
  document.querySelectorAll('.course-nav').forEach((button) => button.classList.remove('active'));
}

function actionBucket(action) {
  if (action.completed) return 'completed';
  if (!action.dueAt || Number.isNaN(new Date(action.dueAt).getTime())) return 'undated';
  const remaining = new Date(action.dueAt).getTime() - Date.now();
  if (remaining < 0) return 'overdue';
  if (remaining <= 7 * 24 * 60 * 60 * 1000) return 'soon';
  return 'later';
}

function actionCenterCard(action) {
  const isEnglish = settings.interfaceLanguage === 'en';
  const bucket = actionBucket(action);
  const state = threadAttentionState(action.courseId, action.threadId);
  const encoded = encodeActionAttr({
    id: action.id,
    title: action.title,
    details: action.details,
    dueAt: action.dueAt,
    kind: action.kind,
  });
  return `
    <article class="action-center-card ${action.completed ? 'completed' : ''}">
      ${actionCheckHtml(Boolean(action.completed), action.key, action.id)}
      <div class="action-center-copy">
        <div><span class="course-chip">${esc(action.courseCode || action.courseName)}</span>${action.inferred ? `<span class="due-chip due-undated">${isEnglish ? 'Legacy inference' : '旧摘要推断'}</span>` : ''}<span class="due-chip due-${bucket}">${esc({
          overdue: isEnglish ? 'Overdue' : '已逾期',
          soon: isEnglish ? 'Due soon' : '即将截止',
          later: isEnglish ? 'Later' : '之后',
          undated: isEnglish ? 'No exact date' : '无准确日期',
          completed: isEnglish ? 'Completed' : '已完成',
        }[bucket])}</span></div>
        <h3>${esc(action.title)}</h3>
        ${action.details ? `<p>${esc(action.details)}</p>` : ''}
        <small>#${esc(action.threadNumber)} · ${esc(action.threadTitle || '')}</small>
        ${action.dueAt ? `<time>${new Date(action.dueAt).toLocaleString(settings.interfaceLanguage, { hour12: false })}</time>` : ''}
      </div>
      <div class="action-center-buttons">
        ${action.dueAt ? `<button type="button" class="calendar-action" data-action="${encoded}" data-course-id="${esc(action.courseId)}" data-course-code="${esc(action.courseCode || '')}" data-course-name="${esc(action.courseName || '')}" data-thread-id="${esc(action.threadId)}" data-source-url="${esc(action.sourceUrl || '')}">${isEnglish ? 'Calendar' : '加入日历'}</button>` : ''}
        ${safeLink(action.sourceUrl, isEnglish ? 'Source ↗' : '原帖 ↗')}
      </div>
    </article>`;
}

function renderActionsReader(preserveReaderScroll = false) {
  const isEnglish = settings.interfaceLanguage === 'en';
  const scrollTop = preserveReaderScroll ? $('reader').scrollTop : 0;
  const visible = actionItems.filter((action) => actionFilter === 'all'
    ? true
    : actionFilter === 'pending'
      ? !action.completed
      : actionBucket(action) === actionFilter);
  $('reader').innerHTML = `
    <article class="digest-view action-view">
      <header class="digest-hero">
        <div class="eyebrow">${isEnglish ? 'ACTION CENTER' : '行动中心'}</div>
        <h1>${isEnglish ? 'What you need to do' : '接下来要做什么'}</h1>
        <p>${isEnglish ? 'Concrete tasks extracted from course updates. Dates are only shown when the source stated one.' : '从课程更新中提取具体行动；只有原文明确给出日期时才显示时间。'}</p>
      </header>
      <section class="digest-section">
        ${visible.length
          ? `<div class="action-center-list">${visible.map(actionCenterCard).join('')}</div>`
          : `<div class="today-calm"><span>✓</span><h2>${isEnglish ? 'No actions in this group' : '这一组暂时没有行动项'}</h2><p>${isEnglish ? 'New structured digests will add tasks here automatically.' : '之后生成的新结构化摘要会自动把待办放到这里。'}</p></div>`}
      </section>
    </article>`;
  bindThreadActions($('reader'));
  if (preserveReaderScroll) {
    $('reader').scrollTop = scrollTop;
    requestAnimationFrame(() => { $('reader').scrollTop = scrollTop; });
  } else {
    $('reader').scrollTop = 0;
  }
}

function renderActionFilters() {
  const isEnglish = settings.interfaceLanguage === 'en';
  const groups = [
    ['pending', isEnglish ? 'Pending' : '待处理'],
    ['overdue', isEnglish ? 'Overdue' : '已逾期'],
    ['soon', isEnglish ? 'Due in 7 days' : '7 天内截止'],
    ['undated', isEnglish ? 'No exact date' : '无准确日期'],
    ['completed', isEnglish ? 'Completed' : '已完成'],
    ['all', isEnglish ? 'All actions' : '全部行动'],
  ];
  $('report-list').innerHTML = groups.map(([id, label]) => {
    const count = actionItems.filter((action) => id === 'all' ? true : id === 'pending' ? !action.completed : actionBucket(action) === id).length;
    return `<button class="report-item action-filter ${actionFilter === id ? 'active' : ''}" data-filter="${id}">
      <span class="action-filter-icon">${id === 'completed' ? '✓' : ''}</span>
      <span class="report-copy"><b>${esc(label)}</b></span><span class="report-total-badge">${count}</span>
    </button>`;
  }).join('');
  document.querySelectorAll('.action-filter').forEach((button) => {
    button.onclick = () => {
      actionFilter = button.dataset.filter;
      renderActionFilters();
      renderActionsReader();
    };
  });
}

async function openActions(options = {}) {
  const preserveReaderScroll = Boolean(options.preserveReaderScroll);
  const gen = beginView('actions');
  currentCourseId = null;
  setOverviewActive('btn-actions');
  $('active-course-title').textContent = settings.interfaceLanguage === 'en' ? 'Action center' : '行动中心';
  $('active-course-meta').textContent = settings.interfaceLanguage === 'en' ? 'Deadlines, setup and follow-ups' : '截止日期、准备事项与后续跟进';
  const [items, nextAttention] = await Promise.all([
    window.api.getActions(),
    window.api.getAttention(),
  ]);
  if (!isViewCurrent(gen, 'actions')) return;
  attention = nextAttention || attention;
  actionItems = items || [];
  const pending = actionItems.filter((action) => !action.completed).length;
  $('action-count').textContent = pending;
  $('report-total').innerHTML = `<span class="report-total-badge">${actionItems.length}</span>`;
  renderActionFilters();
  renderActionsReader(preserveReaderScroll);
}

function renderKnowledgeCourseFilters() {
  const isEnglish = settings.interfaceLanguage === 'en';
  const courses = settings.selectedCourses || [];
  const items = [{ id: '', code: isEnglish ? 'All courses' : '全部课程', name: isEnglish ? 'Search the complete archive' : '搜索完整摘要档案' }, ...courses];
  $('report-list').innerHTML = items.map((course) => `
    <button class="report-item knowledge-course ${String(knowledgeCourseId || '') === String(course.id || '') ? 'active' : ''}" data-course-id="${esc(course.id || '')}">
      <span class="course-glyph">${esc(course.id ? courseGlyph(course) : 'ALL')}</span>
      <span class="report-copy"><b>${esc(course.code || course.name)}</b><time>${esc(course.name || '')}</time></span>
    </button>`).join('');
  document.querySelectorAll('.knowledge-course').forEach((button) => {
    button.onclick = () => {
      knowledgeCourseId = button.dataset.courseId || null;
      renderKnowledgeCourseFilters();
      if (knowledgeQuery) runKnowledgeSearch(false);
    };
  });
}

function renderKnowledgeShell() {
  const isEnglish = settings.interfaceLanguage === 'en';
  $('reader').innerHTML = `
    <article class="digest-view knowledge-view">
      <header class="digest-hero">
        <div class="eyebrow">${isEnglish ? 'COURSE KNOWLEDGE' : '课程知识库'}</div>
        <h1>${isEnglish ? 'Find what was already answered' : '查找已经讨论过的答案'}</h1>
        <p>${isEnglish ? 'Search summaries locally, or ask the configured model to answer only from cited course sources.' : '可以本地搜索摘要，也可以让当前模型只根据课程来源回答。'}</p>
      </header>
      <div class="knowledge-search">
        <input id="knowledge-query" value="${esc(knowledgeQuery)}" placeholder="${isEnglish ? 'e.g. Is late submission allowed?' : '例如：作业允许迟交吗？'}" />
        <button id="knowledge-search-button" class="secondary">${isEnglish ? 'Search' : '搜索'}</button>
        <button id="knowledge-ask-button" class="primary">${isEnglish ? 'Ask from sources' : '根据来源回答'}</button>
      </div>
      ${!hasAiConfigured() ? `<div class="ai-missing-banner compact"><div><p>${esc(t('aiMissingAsk'))}</p></div><button type="button" id="configure-ai-knowledge" class="secondary">${esc(t('aiMissingAction'))}</button></div>` : ''}
      <div id="knowledge-answer"></div>
      <div id="knowledge-results" class="thread-card-list knowledge-results">
        <div class="today-calm"><span>⌕</span><h2>${isEnglish ? 'Your digest archive is searchable' : '你的课程摘要已经可以检索'}</h2><p>${isEnglish ? 'Results stay on this device unless you choose the AI answer.' : '普通搜索完全在本机进行；只有点击“根据来源回答”才会调用模型。'}</p></div>
      </div>
    </article>`;
  $('knowledge-search-button').onclick = () => runKnowledgeSearch(false);
  $('knowledge-ask-button').onclick = () => runKnowledgeSearch(true);
  if ($('configure-ai-knowledge')) $('configure-ai-knowledge').onclick = () => openAiSettings();
  $('knowledge-query').onkeydown = (event) => {
    if (event.key === 'Enter') runKnowledgeSearch(false);
  };
}

async function runKnowledgeSearch(withAnswer) {
  if (currentView !== 'knowledge') return;
  const gen = viewGen;
  const input = $('knowledge-query');
  knowledgeQuery = input?.value.trim() || knowledgeQuery;
  if (!knowledgeQuery) return;
  const isEnglish = settings.interfaceLanguage === 'en';
  if (withAnswer && !hasAiConfigured()) {
    const answerEl = $('knowledge-answer');
    if (!answerEl || !isViewCurrent(gen, 'knowledge')) return;
    answerEl.innerHTML = `<div class="knowledge-answer ai-gate">${esc(t('aiMissingAsk'))} <button type="button" id="configure-ai-ask" class="text-btn">${esc(t('aiMissingAction'))}</button></div>`;
    if ($('configure-ai-ask')) $('configure-ai-ask').onclick = () => openAiSettings();
    return;
  }
  const options = { courseId: knowledgeCourseId || null, limit: 30 };
  const resultsEl = $('knowledge-results');
  const answerEl = $('knowledge-answer');
  if (!resultsEl || !isViewCurrent(gen, 'knowledge')) return;
  resultsEl.innerHTML = `<div class="list-empty">${isEnglish ? 'Searching…' : '正在搜索…'}</div>`;
  if (withAnswer && answerEl) {
    answerEl.innerHTML = `<div class="knowledge-answer loading">${isEnglish ? 'Reading matching sources…' : '正在阅读匹配的课程来源…'}</div>`;
  }
  let result;
  try {
    result = withAnswer
      ? await window.api.askKnowledge(knowledgeQuery, options)
      : await window.api.searchKnowledge(knowledgeQuery, options);
  } catch (error) {
    if (!isViewCurrent(gen, 'knowledge')) return;
    const nextResults = $('knowledge-results');
    if (nextResults) {
      nextResults.innerHTML = `<div class="list-empty">${esc(error?.message || String(error))}</div>`;
    }
    if (withAnswer && $('knowledge-answer')) {
      $('knowledge-answer').innerHTML = '';
    }
    return;
  }
  if (!isViewCurrent(gen, 'knowledge')) return;
  const nextResults = $('knowledge-results');
  const nextAnswer = $('knowledge-answer');
  if (!nextResults) return;
  if (!result.ok) {
    nextResults.innerHTML = `<div class="list-empty">${esc(result.error)}</div>`;
    return;
  }
  const results = result.results || [];
  nextResults.innerHTML = results.length
    ? results.map(knowledgeResultHtml).join('')
    : `<div class="today-calm"><span>·</span><h2>${isEnglish ? 'No matching course information' : '没有找到匹配的课程信息'}</h2></div>`;
  bindThreadActions(nextResults);
  if (withAnswer && nextAnswer) {
    nextAnswer.innerHTML = result.answer
      ? `<article class="knowledge-answer"><div><span>${isEnglish ? 'Grounded answer' : '基于课程来源的回答'}</span><span class="confidence-${esc(result.confidence)}">${esc(result.confidence)} · ${Number(result.aiUsage?.inputTokens || 0) + Number(result.aiUsage?.outputTokens || 0)} tokens</span></div><p>${esc(result.answer)}</p>${(result.sources || []).map((source) => safeLink(source.sourceUrl, `${source.course} #${source.threadNumber}`)).join('')}</article>`
      : `<div class="knowledge-answer">${isEnglish ? 'The saved sources do not answer this question yet.' : '现有课程来源还不足以回答这个问题。'}</div>`;
  }
}

async function openKnowledge() {
  beginView('knowledge');
  currentCourseId = null;
  setOverviewActive('btn-knowledge');
  $('active-course-title').textContent = settings.interfaceLanguage === 'en' ? 'Course knowledge' : '课程知识库';
  $('active-course-meta').textContent = settings.interfaceLanguage === 'en' ? 'Local search · grounded answers' : '本地搜索 · 有来源回答';
  $('report-total').textContent = '';
  renderKnowledgeCourseFilters();
  renderKnowledgeShell();
}

function updateIgnoredCount() {
  $('ignored-count').textContent = (settings.ignoredThreads || []).length;
}

async function ignoreThread(button) {
  const result = await window.api.ignoreThread({
    courseId: button.dataset.courseId,
    threadId: button.dataset.threadId,
    number: button.dataset.number,
    title: button.dataset.title,
    courseCode: button.dataset.courseCode,
    courseName: button.dataset.courseName,
  });
  if (!result.ok) {
    setStatus({ stage: 'error', message: result.error });
    return;
  }
  settings.ignoredThreads = result.ignoredThreads;
  updateIgnoredCount();
  setStatus({
    stage: 'complete',
    message: settings.interfaceLanguage === 'en'
      ? `Ignored #${button.dataset.number}. It will no longer be checked.`
      : `已忽略 #${button.dataset.number}，以后不再检测或提醒。`,
  });
  if (currentView === 'today') await openToday();
  else {
    button.textContent = settings.interfaceLanguage === 'en' ? 'Ignored' : '已忽略';
    button.classList.add('is-ignored');
    button.disabled = true;
  }
}

function bindThreadActions(root) {
  root.querySelectorAll('.ignore-thread-btn:not(:disabled)').forEach((button) => {
    button.onclick = () => ignoreThread(button);
  });
  root.querySelectorAll('.attention-toggle').forEach((button) => {
    button.onclick = async () => {
      const current = attention.threads?.[button.dataset.key] || {};
      let patch = {};
      if (button.dataset.kind === 'read') patch = { readAt: current.readAt ? null : new Date().toISOString() };
      if (button.dataset.kind === 'bookmark') patch = { bookmarked: !current.bookmarked };
      if (button.dataset.kind === 'snooze') {
        const isActive = current.snoozedUntil && new Date(current.snoozedUntil) > new Date();
        patch = { snoozedUntil: isActive ? null : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() };
      }
      await updateAttentionAndRefresh(button.dataset.key, patch);
    };
  });
  root.querySelectorAll('.priority-override').forEach((select) => {
    select.onchange = () => updateAttentionAndRefresh(select.dataset.key, {
      priorityOverride: select.value || null,
      priorityFeedbackAt: new Date().toISOString(),
    });
  });
  root.querySelectorAll('.notify-mode').forEach((select) => {
    select.onchange = () => updateAttentionAndRefresh(select.dataset.key, { notifyMode: select.value });
  });
  root.querySelectorAll('.apply-category-rule').forEach((button) => {
    button.onclick = async () => {
      const state = attention.threads?.[button.dataset.key] || {};
      const priority = state.priorityOverride || button.dataset.priority;
      const existing = attention.courseRules?.[String(button.dataset.courseId)] || {};
      const result = await window.api.updateCourseRule(button.dataset.courseId, {
        categoryPriorities: {
          ...(existing.categoryPriorities || {}),
          [button.dataset.category]: priority,
        },
      });
      if (result.ok) {
        attention.courseRules[String(button.dataset.courseId)] = result.rule;
        setStatus({
          stage: 'complete',
          message: settings.interfaceLanguage === 'en'
            ? 'Course category preference saved.'
            : '已保存本课程同类帖子的优先级偏好。',
        });
        await refreshCurrentView();
      }
    };
  });
  root.querySelectorAll('.action-check').forEach((button) => {
    button.onclick = async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (button.disabled) return;
      const key = button.dataset.key;
      const actionId = button.dataset.actionId;
      button.disabled = true;
      try {
        const result = await window.api.toggleCompletedAction(key, actionId);
        if (!result.ok) {
          setStatus({ stage: 'error', message: result.error });
          return;
        }
        attention.threads ||= {};
        attention.threads[key] = result.attention;
        const isDone = (result.attention.completedActions || []).map(String).includes(String(actionId));
        const row = button.closest('.inline-action, .action-center-card');
        if (row) row.classList.toggle('completed', isDone);
        button.classList.toggle('is-checked', isDone);
        button.setAttribute('aria-pressed', isDone ? 'true' : 'false');
        button.setAttribute('aria-label', isDone ? 'Restore' : 'Complete');
        actionItems = actionItems.map((action) =>
          action.key === key && String(action.id) === String(actionId)
            ? { ...action, completed: isDone }
            : action);
        void refreshActionBadge();
        if (currentView === 'actions') {
          const matched = actionItems.find((action) => action.key === key && String(action.id) === String(actionId));
          const stillInFilter = matched && (
            actionFilter === 'all'
            || (actionFilter === 'pending' && !matched.completed)
            || (actionFilter === 'completed' && matched.completed)
            || (!['pending', 'completed', 'all'].includes(actionFilter) && actionBucket(matched) === actionFilter)
          );
          const scrollTop = $('reader')?.scrollTop || 0;
          renderActionFilters();
          if (!stillInFilter) renderActionsReader(true);
          else if ($('reader')) {
            $('reader').scrollTop = scrollTop;
            requestAnimationFrame(() => { if ($('reader')) $('reader').scrollTop = scrollTop; });
          }
        }
      } finally {
        button.disabled = false;
      }
    };
  });
  root.querySelectorAll('.calendar-action').forEach((button) => {
    button.onclick = async (event) => {
      event.preventDefault();
      event.stopPropagation();
      let action;
      try {
        action = decodeActionAttr(button.getAttribute('data-action'));
      } catch {
        setStatus({ stage: 'error', message: settings.interfaceLanguage === 'en' ? 'Could not read this action.' : '无法读取该行动项。' });
        return;
      }
      const result = await window.api.exportActionCalendar(action, {
        courseId: button.dataset.courseId,
        courseCode: button.dataset.courseCode,
        courseName: button.dataset.courseName,
        threadId: button.dataset.threadId,
        sourceUrl: button.dataset.sourceUrl,
      });
      if (!result.ok && !result.canceled) setStatus({ stage: 'error', message: result.error });
      if (result.ok) setStatus({ stage: 'complete', message: settings.interfaceLanguage === 'en' ? 'Calendar file exported.' : '日历文件已导出。' });
    };
  });
}

async function refreshActionBadge() {
  try {
    const actions = await window.api.getActions();
    if (!$('action-count')) return;
    $('action-count').textContent = (actions || []).filter((action) => !action.completed).length;
    if (currentView === 'actions') actionItems = actions || actionItems;
  } catch {
    // Ignore badge refresh failures; the next navigation will resync.
  }
}

async function updateAttentionAndRefresh(key, patch) {
  const startedView = currentView;
  const startedGen = viewGen;
  const result = await window.api.updateThreadAttention(key, patch);
  if (!result.ok) {
    setStatus({ stage: 'error', message: result.error });
    return;
  }
  attention.threads ||= {};
  attention.threads[key] = result.attention;
  if (viewGen !== startedGen || currentView !== startedView) return;
  const scrollTop = $('reader')?.scrollTop || 0;
  if (currentView === 'today') {
    todayItems = todayItems.map((item) => ({
      ...item,
      thread: decorateThread(item.thread, item.courseId),
    }));
    $('today-count').textContent = todayItems.filter((item) =>
      !item.thread.attention?.isRead && ['urgent', 'important'].includes(priorityForThread(item.thread))).length;
    renderTodayFilters();
    renderTodayReader(true);
    if ($('reader')) {
      $('reader').scrollTop = scrollTop;
      requestAnimationFrame(() => { if ($('reader')) $('reader').scrollTop = scrollTop; });
    }
    return;
  }
  if (currentView === 'actions') {
    await openActions({ preserveReaderScroll: true });
    return;
  }
  if (currentView === 'knowledge') return;
  if (currentDigestId) {
    await openDigest(currentDigestId, currentDigestButton);
    if ($('reader') && viewGen === startedGen) {
      $('reader').scrollTop = scrollTop;
      requestAnimationFrame(() => { if ($('reader')) $('reader').scrollTop = scrollTop; });
    }
  }
}

async function refreshCurrentView() {
  if (currentView === 'today') return openToday();
  if (currentView === 'actions') return openActions();
  if (currentView === 'knowledge') return;
  if (currentDigestId) return openDigest(currentDigestId, currentDigestButton);
}

function showIgnoredModal() {
  const isEnglish = settings.interfaceLanguage === 'en';
  const ignored = settings.ignoredThreads || [];
  $('ignored-list').innerHTML = ignored.length
    ? ignored.map((item) => `
      <article class="ignored-item">
        <div><small>${esc(item.courseCode || item.courseName || '')} · #${esc(item.number)}</small><b>${esc(item.title || (isEnglish ? 'Untitled thread' : '未命名帖子'))}</b></div>
        <button class="restore-thread-btn" data-key="${esc(item.key)}">${isEnglish ? 'Restore' : '恢复检测'}</button>
      </article>`).join('')
    : `<div class="list-empty">${isEnglish ? 'No ignored threads.' : '目前没有已忽略的帖子。'}</div>`;
  $('ignored-list').querySelectorAll('.restore-thread-btn').forEach((button) => {
    button.onclick = async () => {
      const result = await window.api.restoreThread(button.dataset.key);
      if (!result.ok) return;
      settings.ignoredThreads = result.ignoredThreads;
      updateIgnoredCount();
      showIgnoredModal();
      if (currentView === 'today') await openToday();
    };
  });
  $('ignored-modal').classList.remove('hidden');
}

function providerById(id) {
  return providers.find((provider) => provider.id === id) || providers[0];
}

function syncProviderUi(resetValues = false) {
  const provider = providerById($('w-provider').value);
  if (!provider) return;
  if (resetValues) {
    $('w-base-url').value = provider.baseUrl || '';
    $('w-model').value = provider.recommendedModel || '';
  }
  $('model-options').innerHTML = (provider.models || []).map((model) => `<option value="${esc(model)}"></option>`).join('');
  $('w-ai-key').disabled = false;
  $('w-ai-key').placeholder = provider.apiKeyOptional ? 'Optional' : 'sk-…';
  $('provider-choice-title').textContent = provider.id === 'deepseek'
    ? 'DeepSeek V4 Pro'
    : `${provider.name} · ${provider.recommendedModel || '自定义模型'}`;
  $('provider-choice-subtitle').textContent = settings.interfaceLanguage === 'en'
    ? 'Official endpoint and recommended model are filled automatically'
    : '自动使用官方接口与推荐模型';
  $('provider-note').textContent = provider.id === 'deepseek'
    ? (settings.interfaceLanguage === 'en'
      ? 'We will first verify that this key can access deepseek-v4-pro, then send a tiny test request.'
      : '会先确认此 Key 可访问 deepseek-v4-pro，再发送一条极小的测试请求。')
    : `${provider.name} · ${provider.priceHint}`;
  $('advanced-ai-settings').open = provider.id === 'custom';
  providerTested = false;
  $('provider-status').textContent = '';
}

async function verifyProviderConnection() {
  const provider = providerById($('w-provider').value);
  const key = $('w-ai-key').value.trim();
  if (!provider.apiKeyOptional && !key) {
    $('provider-status').className = 'inline-status error';
    $('provider-status').textContent = settings.interfaceLanguage === 'en' ? 'Enter an API key first.' : '请先填写 API Key。';
    return false;
  }
  $('provider-status').className = 'inline-status';
  $('provider-status').textContent = settings.interfaceLanguage === 'en'
    ? 'Checking model access and sending a tiny test request…'
    : '正在检查模型权限并发送一条极小的测试请求…';
  const result = await window.api.testProvider({
    providerId: provider.id,
    baseUrl: $('w-base-url').value.trim(),
    model: $('w-model').value.trim(),
  }, key);
  providerTested = result.ok;
  $('provider-status').className = `inline-status ${result.ok ? 'success' : 'error'}`;
  if (result.ok) {
    if (result.selectedModel) $('w-model').value = result.selectedModel;
    $('provider-status').textContent = settings.interfaceLanguage === 'en'
      ? `✓ Connected · ${result.selectedModel || provider.name}`
      : `✓ 连接成功 · 实际使用 ${result.selectedModel || provider.name}`;
    return true;
  }
  $('provider-status').textContent = result.error;
  return false;
}

function renderCoursePicker() {
  const selected = new Set((settings.selectedCourseIds || []).map(String));
  const picker = $('course-picker');
  if (!scannedCourses.length) {
    picker.innerHTML = `<div class="picker-placeholder">${esc(t('scanPrompt'))}</div>`;
    $('course-picker-count').textContent = '';
    return;
  }
  picker.innerHTML = scannedCourses.map((course) => `
    <label class="course-option">
      <input type="checkbox" value="${esc(course.id)}" ${selected.has(String(course.id)) ? 'checked' : ''}>
      <span><b>${esc(course.code || course.name)}</b><small>${esc(course.name || '')}</small></span>
      <span class="status-pill ${course.status === 'active' ? 'active' : ''}">${esc(course.status || 'unknown')}</span>
    </label>
  `).join('');
  picker.querySelectorAll('input').forEach((input) => input.addEventListener('change', updateCourseCount));
  updateCourseCount();
}

function selectedCourseIdsFromPicker() {
  return [...$('course-picker').querySelectorAll('input:checked')].map((input) => input.value);
}

function updateCourseCount() {
  const count = selectedCourseIdsFromPicker().length;
  $('course-picker-count').textContent = settings.interfaceLanguage === 'en' ? `${count} selected` : `已选择 ${count} 门`;
}

function encodeActionAttr(action) {
  return encodeURIComponent(JSON.stringify(action));
}

function decodeActionAttr(value) {
  return JSON.parse(decodeURIComponent(String(value || '')));
}

function normalizeScheduleTime(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/);
  if (!match) return '';
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return '';
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function syncScheduleEditorState() {
  const enabled = $('w-schedule-enabled').checked;
  $('schedule-times-editor').classList.toggle('is-disabled', !enabled);
  $('add-schedule-time').disabled = !enabled;
}

function renderScheduleTimes(times = ['08:00', '20:00']) {
  const list = $('schedule-times-list');
  const values = (times.length ? times : ['08:00']).map((time) => normalizeScheduleTime(time) || '08:00');
  list.innerHTML = values.map((time, index) => `
    <div class="schedule-time-row">
      <input type="time" class="schedule-time-input" value="${esc(time)}" required />
      <button type="button" class="text-btn schedule-remove-time" data-index="${index}" ${values.length <= 1 ? 'disabled' : ''}>${esc(t('scheduleRemoveTime'))}</button>
    </div>
  `).join('');
  list.querySelectorAll('.schedule-remove-time').forEach((button) => {
    button.onclick = () => {
      const next = collectScheduleTimes().filter((_, index) => index !== Number(button.dataset.index));
      renderScheduleTimes(next.length ? next : ['08:00']);
      syncScheduleEditorState();
    };
  });
  syncScheduleEditorState();
}

function collectScheduleTimes() {
  return [...document.querySelectorAll('.schedule-time-input')]
    .map((input) => normalizeScheduleTime(input.value))
    .filter(Boolean)
    .filter((time, index, all) => all.indexOf(time) === index)
    .sort();
}

async function openWizard(isEditing = false) {
  editing = isEditing;
  wizardStep = isEditing ? 2 : 1;
  // Verification is intentionally per wizard session. A stored key may have
  // expired, lost model access, or been replaced since the previous run.
  providerTested = false;
  scannedCourses = await window.api.getCourses();
  if (!scannedCourses.length && settings.selectedCourses?.length) {
    scannedCourses = settings.selectedCourses;
  }
  $('wizard-card').classList.toggle('is-editing', isEditing);
  $('settings-nav').classList.toggle('hidden', !isEditing);
  $('wizard-close').classList.toggle('hidden', !isEditing);
  $('w-interface-language').value = settings.interfaceLanguage || 'zh-CN';
  $('w-summary-language').value = settings.summaryLanguage || 'zh-CN';
  $('w-ed-token').value = settings.edToken || '';
  detectedEdRegion = settings.edRegion || 'au';
  $('w-provider').value = settings.ai?.providerId || 'deepseek';
  syncProviderUi(false);
  $('w-base-url').value = settings.ai?.baseUrl || providerById($('w-provider').value)?.baseUrl || '';
  $('w-model').value = settings.ai?.model || providerById($('w-provider').value)?.recommendedModel || '';
  $('w-ai-key').value = settings.aiApiKey || '';
  $('w-allow-lan').checked = Boolean(settings.localApi?.allowLan);
  $('w-schedule-enabled').checked = settings.schedule?.enabled !== false;
  $('w-auto-update').checked = settings.update?.autoCheck !== false;
  $('w-crash-reports').checked = Boolean(settings.privacy?.crashReports);
  if ($('w-feedback-note')) $('w-feedback-note').value = '';
  renderScheduleTimes(settings.schedule?.times?.length ? settings.schedule.times : ['08:00', '20:00']);
  const mode = settings.initialSyncMode || 'fromNow';
  document.querySelector(`input[name="sync-mode"][value="${mode}"]`).checked = true;
  renderCoursePicker();
  showWizardStep();
  $('wizard').classList.remove('hidden');
  void refreshAboutPanel();
}

function showWizardStep() {
  document.querySelectorAll('.wizard-step').forEach((section) => {
    section.classList.toggle('hidden', Number(section.dataset.step) !== wizardStep);
  });
  document.querySelectorAll('.step-dot').forEach((dot, index) => {
    dot.classList.toggle('active', index + 1 === wizardStep);
    dot.classList.toggle('done', index + 1 < wizardStep);
  });
  document.querySelectorAll('.settings-nav-item').forEach((button) => {
    button.classList.toggle('active', Number(button.dataset.module) === wizardStep);
  });

  // About panel is settings-only; keep onboarding on the original 4 steps.
  document.querySelector('.wizard-step[data-step="5"]')?.classList.toggle('hidden', !editing || wizardStep !== 5);
  if (editing) {
    $('wizard-kicker').textContent = t('settingsKicker');
    $('wizard-title').textContent = t('settingsTitle');
    $('wizard-back').classList.add('hidden');
    $('wizard-next').textContent = t('saveSettings');
    const languageStep = document.querySelector('.wizard-step[data-step="1"]');
    const scheduleStep = document.querySelector('.wizard-step[data-step="4"]');
    languageStep.querySelector('h2').textContent = t('settingsLanguageTitle');
    languageStep.querySelector('.lead').textContent = t('settingsLanguageBody');
    scheduleStep.querySelector('h2').textContent = t('settingsScheduleTitle');
    scheduleStep.querySelector('.lead').textContent = t('settingsScheduleBody');
    if (wizardStep === 5) void refreshAboutPanel();
  } else {
    $('wizard-kicker').textContent = 'ED DIGEST';
    $('wizard-title').textContent = settings.interfaceLanguage === 'en' ? 'Welcome to Ed Digest' : '欢迎使用 Ed Digest';
    $('wizard-back').classList.toggle('hidden', wizardStep === 1);
    $('wizard-next').textContent = wizardStep === 4 ? t('finish') : t('next');
  }
  $('wizard-error').textContent = '';
}

function collectSettings() {
  const ids = selectedCourseIdsFromPicker();
  const selected = scannedCourses.filter((course) => ids.includes(String(course.id)));
  const enabled = $('w-schedule-enabled').checked;
  const times = collectScheduleTimes();
  return {
    ...settings,
    interfaceLanguage: $('w-interface-language').value,
    summaryLanguage: $('w-summary-language').value,
    edToken: $('w-ed-token').value.trim(),
    edRegion: detectedEdRegion,
    selectedCourseIds: ids,
    selectedCourses: selected,
    ai: {
      providerId: $('w-provider').value,
      baseUrl: $('w-base-url').value.trim(),
      model: $('w-model').value.trim(),
    },
    aiApiKey: $('w-ai-key').value.trim(),
    schedule: {
      enabled,
      times: enabled ? times : (times.length ? times : ['08:00', '20:00']),
    },
    localApi: {
      ...(settings.localApi || {}),
      allowLan: $('w-allow-lan').checked,
    },
    privacy: {
      ...(settings.privacy || {}),
      crashReports: Boolean($('w-crash-reports')?.checked),
    },
    update: {
      ...(settings.update || {}),
      autoCheck: Boolean($('w-auto-update')?.checked),
      autoDownload: true,
    },
    initialSyncMode: document.querySelector('input[name="sync-mode"]:checked')?.value || settings.initialSyncMode || 'fromNow',
  };
}

function validateModule(module) {
  const isEnglish = ($('w-interface-language').value || settings.interfaceLanguage) === 'en';
  if (module === 2) {
    if (!$('w-ed-token').value.trim()) return isEnglish ? 'Enter an Ed token.' : '请填写 Ed Token。';
    if (!scannedCourses.length) return isEnglish ? 'Scan courses first.' : '请先扫描课程。';
    if (!selectedCourseIdsFromPicker().length) return isEnglish ? 'Choose at least one course.' : '请至少选择一门课程。';
  }
  if (module === 3) {
    const provider = providerById($('w-provider').value);
    const key = $('w-ai-key').value.trim();
    // Key is optional: syncing still works without AI. If a key is entered, require endpoint/model.
    if (key || provider.apiKeyOptional) {
      if (!$('w-base-url').value.trim() || !$('w-model').value.trim()) {
        return isEnglish ? 'Enter the API URL and model.' : '请填写 API 地址和模型名称。';
      }
    }
  }
  if (module === 4 && $('w-schedule-enabled').checked && !collectScheduleTimes().length) {
    return t('scheduleNeedTime');
  }
  return '';
}

function validateCurrentStep() {
  return validateModule(wizardStep);
}

function validateAllSettings() {
  return validateModule(2) || validateModule(3) || validateModule(4) || '';
}

async function finishWizard() {
  const nextSettings = collectSettings();
  $('wizard-next').disabled = true;
  $('wizard-error').textContent = editing
    ? (settings.interfaceLanguage === 'en' ? 'Saving settings…' : '正在保存设置…')
    : (settings.interfaceLanguage === 'en' ? 'Saving and preparing course baselines…' : '正在保存并建立课程更新基线…');
  const result = await window.api.completeOnboarding(nextSettings);
  $('wizard-next').disabled = false;
  if (!result.ok) {
    $('wizard-error').textContent = result.error;
    return;
  }
  settings = await window.api.getSettings();
  editing = false;
  $('wizard-card').classList.remove('is-editing');
  $('settings-nav').classList.add('hidden');
  applyLocale();
  $('wizard').classList.add('hidden');
  await refreshCourses();
}

async function refreshCourses(options = {}) {
  const preserveReaderScroll = Boolean(options.preserveReaderScroll);
  const startedGen = viewGen;
  const startedView = currentView;
  const [digests, actions] = await Promise.all([window.api.listDigests(), window.api.getActions()]);
  $('action-count').textContent = (actions || []).filter((action) => !action.completed).length;
  const countByCourse = new Map();
  for (const digest of digests) countByCourse.set(String(digest.courseId), (countByCourse.get(String(digest.courseId)) || 0) + 1);
  const courses = settings.selectedCourses || [];
  $('course-total').textContent = courses.length;
  $('course-list').innerHTML = courses.map((course) => `
    <button class="course-nav" data-course-id="${esc(course.id)}">
      <span class="course-glyph">${esc(courseGlyph(course))}</span>
      <span class="course-nav-copy">
        <b>${esc(course.code || course.name)}</b>
        <small>${esc(course.name || '')}</small>
      </span>
      <span class="course-count">${countByCourse.get(String(course.id)) || 0}</span>
    </button>
  `).join('');
  document.querySelectorAll('.course-nav').forEach((button) => {
    button.onclick = () => selectCourse(button.dataset.courseId);
  });
  updateIgnoredCount();
  // A newer navigation already owns the reader; only refresh sidebar chrome above.
  if (viewGen !== startedGen) return;
  const stillSelected = courses.some((course) => String(course.id) === String(currentCourseId));
  if (startedView === 'today' || !courses.length) await openToday({ preserveReaderScroll });
  else if (startedView === 'actions') await openActions({ preserveReaderScroll });
  else if (startedView === 'knowledge') await openKnowledge();
  else await selectCourse(stillSelected ? currentCourseId : courses[0].id);
}

async function selectCourse(courseId) {
  const gen = beginView('course');
  currentCourseId = String(courseId);
  setOverviewActive('');
  document.querySelectorAll('.course-nav').forEach((button) => button.classList.toggle('active', button.dataset.courseId === currentCourseId));
  const course = (settings.selectedCourses || []).find((item) => String(item.id) === currentCourseId);
  $('active-course-title').textContent = course?.code || course?.name || t('chooseCourse');
  $('active-course-meta').textContent = course?.name || '';
  const reports = await window.api.listDigests(currentCourseId);
  if (!isViewCurrent(gen, 'course') || String(currentCourseId) !== String(courseId)) return;
  const list = $('report-list');
  $('report-total').innerHTML = `<span class="report-total-badge">${reports.length}</span>`;
  if (!reports.length) {
    list.innerHTML = `<div class="list-empty">${esc(t('noReports'))}</div>`;
    $('reader').innerHTML = emptyReaderHtml();
    return;
  }
  list.innerHTML = reports.map((report) => {
    const date = reportDateParts(report.createdAt);
    return `
      <button class="report-item" data-id="${esc(report.id)}">
        <span class="report-date"><strong>${esc(date.day)}</strong><small>${esc(date.month)}</small></span>
        <span class="report-copy">
          <b>${esc(report.mode === 'listing' ? t('listing') : t('summary'))}</b>
          <time>${esc(date.time)}</time>
          <span>${report.updatedThreads} ${esc(t('updatedThreads'))}</span>
        </span>
        <span class="report-chevron" aria-hidden="true">›</span>
      </button>`;
  }).join('');
  document.querySelectorAll('.report-item').forEach((button) => {
    button.onclick = () => openDigest(button.dataset.id, button);
  });
  await openDigest(reports[0].id, list.firstElementChild);
}

async function openDigest(id, button) {
  const gen = ++digestGen;
  currentDigestId = id;
  currentDigestButton = button;
  const digest = await window.api.getDigest(id);
  if (gen !== digestGen || currentDigestId !== id) return;
  if (!digest) return;
  if (currentView !== 'course') return;
  document.querySelectorAll('.report-item').forEach((item) => item.classList.toggle('active', item === button));
  $('reader').innerHTML = Array.isArray(digest.threadSummaries)
    ? renderStructuredDigest(digest)
    : `<article class="md">${mdToHtml(digest.markdown)}</article>`;
  bindThreadActions($('reader'));
  $('reader').scrollTop = 0;
  requestAnimationFrame(() => { $('reader').scrollTop = 0; });
}

function setStatus(payload) {
  const status = $('run-status');
  const copy = status.querySelector('.status-copy');
  const stage = payload?.stage || '';
  status.dataset.state = stage === 'error' ? 'error' : stage === 'complete' ? 'complete' : stage ? 'working' : 'ready';
  copy.textContent = payload?.message || String(payload || '');
}

function updateStatusLabel(status = updateStatusCache) {
  const state = status?.state || 'idle';
  if (state === 'ready') return `${t('updateReadyTitle')}${status.version ? ` · v${status.version}` : ''}`;
  if (state === 'downloading') return `${t('updateDownloading')} ${status.percent || 0}%`;
  if (state === 'available') return t('updateAvailable');
  if (state === 'checking') return t('updateChecking');
  if (state === 'current') return t('updateCurrent');
  if (state === 'dev') return t('updateDev');
  if (state === 'error') return `${t('updateError')}${status.error ? `：${status.error}` : ''}`;
  return settings.interfaceLanguage === 'en' ? 'Waiting' : '待命';
}

function applyUpdateStatus(status = {}) {
  updateStatusCache = status || updateStatusCache;
  const banner = $('update-banner');
  const ready = updateStatusCache.state === 'ready';
  const downloading = updateStatusCache.state === 'downloading' || updateStatusCache.state === 'available';
  banner.classList.toggle('hidden', !(ready || downloading));
  $('update-banner-title').textContent = ready
    ? t('updateReadyTitle')
    : (updateStatusCache.state === 'downloading'
      ? `${t('updateDownloading')} ${updateStatusCache.percent || 0}%`
      : t('updateAvailable'));
  $('update-banner-meta').textContent = updateStatusCache.version
    ? `v${updateStatusCache.currentVersion || ''} → v${updateStatusCache.version}`
    : (updateStatusCache.message || '');
  $('btn-install-update').classList.toggle('hidden', !ready);
  if ($('about-update-status')) $('about-update-status').textContent = updateStatusLabel(updateStatusCache);
}

async function refreshAboutPanel() {
  appInfoCache = await window.api.appInfo();
  updateStatusCache = await window.api.getUpdateStatus();
  if ($('about-version')) $('about-version').textContent = appInfoCache.version || '—';
  const email = appInfoCache.feedbackEmail || 'masonhan@agent.qq.com';
  if ($('about-email-link')) {
    $('about-email-link').textContent = email;
    $('about-email-link').href = `mailto:${email}`;
  }
  if ($('feedback-email-link')) {
    $('feedback-email-link').textContent = email;
    $('feedback-email-link').href = `mailto:${email}`;
  }
  applyUpdateStatus(updateStatusCache);
}

async function prepareDiagnostics(note, statusEl) {
  if (statusEl) {
    statusEl.className = 'inline-status';
    statusEl.textContent = t('feedbackPreparing');
  }
  const result = await window.api.prepareFeedback(note || '');
  if (!result?.ok) {
    if (statusEl) {
      statusEl.className = 'inline-status error';
      statusEl.textContent = `${t('feedbackFailed')}${result?.error ? `：${result.error}` : ''}`;
    }
    return null;
  }
  lastDiagnosticsPath = result.zipPath || result.folderPath || '';
  if (statusEl) {
    statusEl.className = 'inline-status success';
    statusEl.textContent = `${t('feedbackReady')}${lastDiagnosticsPath ? ` (${lastDiagnosticsPath})` : ''}`;
  }
  return result;
}

async function uploadFeedback(note, statusEl) {
  if (statusEl) {
    statusEl.className = 'inline-status';
    statusEl.textContent = t('feedbackUploading');
  }
  const result = await window.api.uploadFeedback(note || '');
  if (result?.ok) {
    if (statusEl) {
      statusEl.className = 'inline-status success';
      statusEl.textContent = `${t('feedbackUploaded')}${result.id ? ` · ${result.id}` : ''}`;
    }
    return result;
  }
  if (result?.error === 'feedback_upload_not_configured') {
    if (statusEl) {
      statusEl.className = 'inline-status error';
      statusEl.textContent = t('feedbackUploadMissing');
    }
    return result;
  }
  if (statusEl) {
    statusEl.className = 'inline-status error';
    statusEl.textContent = `${t('feedbackUploadFailed')}${result?.error ? `：${result.error}` : ''}`;
  }
  return result;
}

async function emailFeedback(note) {
  await window.api.openFeedbackEmail({
    note: note || '',
    attachmentHint: lastDiagnosticsPath || '',
  });
}

async function runUpdateCheck(statusEl) {
  if (statusEl) {
    statusEl.className = 'inline-status';
    statusEl.textContent = t('updateChecking');
  }
  const status = await window.api.checkForUpdates();
  applyUpdateStatus(status);
  if (status?.error === 'update_feed_not_configured') {
    if (statusEl) {
      statusEl.className = 'inline-status error';
      statusEl.textContent = t('updateFeedMissing');
    } else {
      setStatus({ stage: 'error', message: t('updateFeedMissing') });
    }
    return status;
  }
  const label = updateStatusLabel(status);
  if (statusEl) {
    statusEl.className = status.state === 'error' ? 'inline-status error' : 'inline-status success';
    statusEl.textContent = label;
  } else {
    setStatus({
      stage: status.state === 'error' ? 'error' : 'complete',
      message: label,
    });
  }
  return status;
}

function openFeedbackModal() {
  $('feedback-note').value = '';
  $('feedback-status').className = 'inline-status';
  $('feedback-status').textContent = '';
  $('feedback-modal').classList.remove('hidden');
}

function openAboutSettings() {
  openWizard(true).then(() => {
    wizardStep = 5;
    showWizardStep();
  });
}

async function showApiModal() {
  const info = await window.api.appInfo();
  $('api-url').value = info.apiUrl;
  $('api-token').value = settings.localApiToken || '';
  $('mcp-config').textContent = `${info.lanUrls?.length ? `Mobile preview URLs:\n${info.lanUrls.join('\n')}\n\n` : ''}${JSON.stringify({
    mcpServers: {
      'ed-digest': {
        command: 'node',
        args: ['<installation-path>/resources/app.asar.unpacked/mcp-server.js'],
        env: {
          ED_DIGEST_API_URL: info.apiUrl,
          ED_DIGEST_API_TOKEN: '<copy the token shown above>',
        },
      },
    },
  }, null, 2)}`;
  $('api-modal').classList.remove('hidden');
}

function installRendererErrorHooks() {
  window.addEventListener('error', (event) => {
    void window.api.reportRendererError({
      kind: 'window.onerror',
      message: event.message || String(event.error || 'error'),
      stack: event.error?.stack || '',
      source: event.filename || '',
      lineno: event.lineno || 0,
      colno: event.colno || 0,
    });
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    void window.api.reportRendererError({
      kind: 'unhandledrejection',
      message: reason?.message || String(reason || 'rejection'),
      stack: reason?.stack || '',
    });
  });
}

async function init() {
  installRendererErrorHooks();
  settings = await window.api.getSettings();
  attention = await window.api.getAttention();
  lastRun = await window.api.getLastRun();
  providers = await window.api.getProviders();
  $('w-provider').innerHTML = providers.map((provider) => `<option value="${esc(provider.id)}">${esc(provider.name)} · ${esc(provider.priceHint)}</option>`).join('');
  applyLocale();
  applyUpdateStatus(await window.api.getUpdateStatus());
  if (!settings.onboardingComplete) await openWizard(false);
  else await refreshCourses();
}

$('w-interface-language').onchange = () => {
  settings.interfaceLanguage = $('w-interface-language').value;
  applyLocale();
  updateCourseCount();
  if (!$('wizard').classList.contains('hidden')) {
    renderScheduleTimes(collectScheduleTimes().length ? collectScheduleTimes() : ['08:00', '20:00']);
    showWizardStep();
  }
};
$('w-schedule-enabled').onchange = () => syncScheduleEditorState();
$('add-schedule-time').onclick = () => {
  const times = collectScheduleTimes();
  if (times.length >= 12) return;
  let next = '08:00';
  for (let hour = 8; hour < 24; hour += 1) {
    const candidate = `${String(hour).padStart(2, '0')}:00`;
    if (!times.includes(candidate)) {
      next = candidate;
      break;
    }
  }
  renderScheduleTimes([...times, next]);
};
$('w-provider').onchange = () => {
  $('w-ai-key').value = '';
  syncProviderUi(true);
};
$('w-ai-key').oninput = () => { providerTested = false; $('provider-status').textContent = ''; };
$('w-model').oninput = () => { providerTested = false; $('provider-status').textContent = ''; };
$('w-base-url').oninput = () => { providerTested = false; $('provider-status').textContent = ''; };
$('btn-scan-courses').onclick = async () => {
  $('course-scan-status').className = 'inline-status';
  $('course-scan-status').textContent = settings.interfaceLanguage === 'en' ? 'Scanning all courses…' : '正在扫描账号中的全部课程…';
  const result = await window.api.scanCourses($('w-ed-token').value.trim());
  if (!result.ok) {
    $('course-scan-status').className = 'inline-status error';
    $('course-scan-status').textContent = result.error;
    return;
  }
  detectedEdRegion = result.region || 'au';
  scannedCourses = result.courses;
  $('course-scan-status').className = 'inline-status success';
  $('course-scan-status').textContent = settings.interfaceLanguage === 'en'
    ? `${result.user.name}: found ${result.courses.length} courses · region detected automatically`
    : `${result.user.name}：发现 ${result.courses.length} 门课程（含历史课程，区域已自动识别）`;
  renderCoursePicker();
};
$('select-active').onclick = () => {
  $('course-picker').querySelectorAll('.course-option').forEach((option) => {
    option.querySelector('input').checked = option.querySelector('.status-pill').textContent.toLowerCase() === 'active';
  });
  updateCourseCount();
};
$('clear-courses').onclick = () => {
  $('course-picker').querySelectorAll('input').forEach((input) => { input.checked = false; });
  updateCourseCount();
};
$('btn-test-provider').onclick = async () => {
  $('btn-test-provider').disabled = true;
  await verifyProviderConnection();
  $('btn-test-provider').disabled = false;
};
document.querySelectorAll('.settings-nav-item').forEach((button) => {
  button.onclick = () => {
    wizardStep = Number(button.dataset.module);
    showWizardStep();
  };
});
$('wizard-back').onclick = () => { wizardStep -= 1; showWizardStep(); };
$('wizard-next').onclick = async () => {
  if (editing) {
    const error = validateAllSettings();
    if (error) {
      $('wizard-error').textContent = error;
      if (validateModule(2)) wizardStep = 2;
      else if (validateModule(3)) wizardStep = 3;
      else if (validateModule(4)) wizardStep = 4;
      showWizardStep();
      return;
    }
    const provider = providerById($('w-provider').value);
    const hasKey = Boolean($('w-ai-key').value.trim()) || Boolean(provider?.apiKeyOptional);
    if (hasKey && !providerTested) {
      const keyChanged = $('w-ai-key').value.trim() !== (settings.aiApiKey || '');
      const modelChanged = $('w-model').value.trim() !== (settings.ai?.model || '');
      const providerChanged = $('w-provider').value !== (settings.ai?.providerId || '');
      if (keyChanged || modelChanged || providerChanged || !settings.aiApiKey) {
        $('wizard-next').disabled = true;
        const connected = await verifyProviderConnection();
        $('wizard-next').disabled = false;
        if (!connected) {
          wizardStep = 3;
          showWizardStep();
          return;
        }
      }
    }
    await finishWizard();
    return;
  }
  const error = validateCurrentStep();
  if (error) { $('wizard-error').textContent = error; return; }
  if (wizardStep === 3) {
    const provider = providerById($('w-provider').value);
    const hasKey = Boolean($('w-ai-key').value.trim()) || Boolean(provider?.apiKeyOptional);
    if (hasKey && !providerTested) {
      $('wizard-next').disabled = true;
      const connected = await verifyProviderConnection();
      $('wizard-next').disabled = false;
      if (!connected) return;
    }
  }
  if (wizardStep < 4) { wizardStep += 1; showWizardStep(); return; }
  await finishWizard();
};
$('wizard-close').onclick = () => {
  editing = false;
  $('wizard-card').classList.remove('is-editing');
  $('settings-nav').classList.add('hidden');
  $('wizard').classList.add('hidden');
};
$('btn-settings').onclick = () => openWizard(true);
$('btn-feedback').onclick = openFeedbackModal;
$('btn-check-update-sidebar').onclick = async () => {
  $('btn-check-update-sidebar').disabled = true;
  await runUpdateCheck(null);
  $('btn-check-update-sidebar').disabled = false;
};
$('btn-today').onclick = openToday;
$('btn-actions').onclick = openActions;
$('btn-knowledge').onclick = openKnowledge;
$('btn-ignored').onclick = showIgnoredModal;
$('btn-run').onclick = async () => {
  $('btn-run').disabled = true;
  const result = await window.api.runNow();
  $('btn-run').disabled = false;
  if (!result.ok) setStatus({ message: result.error });
};
$('btn-api').onclick = showApiModal;
$('btn-install-update').onclick = async () => {
  await window.api.installUpdate();
};
$('btn-check-updates').onclick = async () => {
  await runUpdateCheck($('about-action-status'));
};
$('btn-upload-feedback').onclick = async () => {
  await uploadFeedback($('w-feedback-note')?.value || '', $('about-action-status'));
};
$('feedback-upload').onclick = async () => {
  await uploadFeedback($('feedback-note').value || '', $('feedback-status'));
};
$('feedback-modal-close').onclick = () => $('feedback-modal').classList.add('hidden');
document.querySelector('#api-modal .modal-close').onclick = () => $('api-modal').classList.add('hidden');
$('ignored-modal-close').onclick = () => $('ignored-modal').classList.add('hidden');
window.api.onProgress(setStatus);
window.api.onDigestsReady(async () => refreshCourses({ preserveReaderScroll: true }));
window.api.onUpdateStatus(applyUpdateStatus);
window.api.onAppError((payload) => {
  if (!payload?.message) return;
  setStatus({
    stage: 'error',
    message: settings.interfaceLanguage === 'en'
      ? `Something went wrong: ${payload.message}`
      : `出现异常：${payload.message}`,
  });
});

init();
