const PRIORITIES = ['urgent', 'important', 'normal', 'low'];

const LOW_SIGNAL_PATTERNS = [
  /\bwelcome(?:\s+to)?\b/i,
  /\bintroduc(?:e|tion)\b/i,
  /\bsay hello\b/i,
  /\bgetting started\b/i,
  /欢迎(来到|加入|参加)?/,
  /自我介绍/,
  /打个招呼/,
];

const URGENT_PATTERNS = [
  /\b(due|deadline|exam|quiz|test)\b.{0,40}\b(today|tomorrow|tonight|hours?)\b/i,
  /\b(cancelled|canceled|rescheduled|changed)\b.{0,50}\b(today|tomorrow|exam|class|deadline)\b/i,
  /(今天|明天|今晚|即将).{0,24}(截止|考试|测验|取消|改期|提交)/,
  /(截止|考试|测验|取消|改期|提交).{0,24}(今天|明天|今晚|即将)/,
];

function normalizePriority(value, fallback = 'normal') {
  return PRIORITIES.includes(value) ? value : fallback;
}

function derivePriority(record = {}) {
  const haystack = `${record.title || ''}\n${record.oneLine || ''}\n${record.text || ''}`.slice(0, 3000);
  if (URGENT_PATTERNS.some((pattern) => pattern.test(haystack))) return 'urgent';
  if (LOW_SIGNAL_PATTERNS.some((pattern) => pattern.test(haystack))) return 'low';
  if (record.isPinned || ['assessment', 'announcement'].includes(record.category)) {
    return 'important';
  }
  if (['qa', 'resources', 'unresolved'].includes(record.category)) return 'normal';
  return 'normal';
}

function priorityRank(value) {
  const index = PRIORITIES.indexOf(value);
  return index === -1 ? PRIORITIES.indexOf('normal') : index;
}

module.exports = {
  PRIORITIES,
  derivePriority,
  normalizePriority,
  priorityRank,
};
