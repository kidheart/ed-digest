function escapeIcs(value = '') {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function actionToIcs(action, context = {}) {
  const due = new Date(action?.dueAt);
  if (!action?.title || Number.isNaN(due.getTime())) throw new Error('这个行动项没有可识别的准确日期');
  const start = formatUtc(due);
  const end = formatUtc(new Date(due.getTime() + 30 * 60 * 1000));
  const uid = `${context.courseId || 'course'}-${context.threadId || 'thread'}-${action.id || Date.now()}@ed-digest.local`;
  const description = [
    action.details,
    context.courseCode || context.courseName,
    context.sourceUrl,
  ].filter(Boolean).join('\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Ed Digest//Course Action//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(uid)}`,
    `DTSTAMP:${formatUtc(new Date())}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcs(action.title)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    context.sourceUrl ? `URL:${escapeIcs(context.sourceUrl)}` : '',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].filter(Boolean).join('\r\n');
}

module.exports = { actionToIcs, escapeIcs, formatUtc };
