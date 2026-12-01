const fs = require('fs');
const path = require('path');
const util = require('util');

const FEEDBACK_EMAIL = 'masonhan@agent.qq.com';

const SECRET_PATTERNS = [
  /\b(Bearer)\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /\b(sk-[A-Za-z0-9]{8,})/gi,
  /\b(Vtg[A-Za-z0-9_\-]{10,})/g,
  /\b(api[_-]?key|apikey|token|secret|password|authorization)\s*[:=]\s*["']?[^"',\s]{8,}/gi,
  /\b(sessionid|_forum_token|localApiToken|edToken|aiApiKey)\s*[:=]\s*["']?[^"',\s]{6,}/gi,
];

function redactText(value) {
  let text = String(value ?? '');
  for (const pattern of SECRET_PATTERNS) {
    text = text.replace(pattern, (match) => {
      if (/^Bearer\s+/i.test(match)) return 'Bearer [REDACTED]';
      if (/^sk-/i.test(match)) return 'sk-[REDACTED]';
      if (/^Vtg/i.test(match)) return 'Vtg[REDACTED]';
      const parts = match.split(/([:=])/);
      if (parts.length >= 3) return `${parts[0]}${parts[1]} [REDACTED]`;
      return '[REDACTED]';
    });
  }
  return text;
}

function formatArgs(args) {
  return args.map((arg) => {
    if (arg instanceof Error) {
      return redactText(`${arg.stack || arg.message}`);
    }
    if (typeof arg === 'string') return redactText(arg);
    try {
      return redactText(util.inspect(arg, { depth: 4, breakLength: 120 }));
    } catch {
      return '[unserializable]';
    }
  }).join(' ');
}

class AppLogger {
  constructor() {
    this.ready = false;
    this.logDir = '';
    this.currentFile = '';
    this.maxBytes = 2 * 1024 * 1024;
    this.keepFiles = 7;
    this._queue = [];
  }

  init(userDataPath) {
    this.logDir = path.join(userDataPath, 'logs');
    fs.mkdirSync(this.logDir, { recursive: true });
    this.currentFile = path.join(this.logDir, `${this._dayStamp()}.log`);
    this.ready = true;
    this.info('logger', `log directory ready: ${this.logDir}`);
    for (const item of this._queue.splice(0)) this._write(item.level, item.scope, item.message);
    this._rotate();
  }

  _dayStamp(date = new Date()) {
    return date.toISOString().slice(0, 10);
  }

  _write(level, scope, message) {
    const line = `${new Date().toISOString()} [${level}] [${scope}] ${redactText(message)}\n`;
    if (!this.ready) {
      this._queue.push({ level, scope, message });
      return;
    }
    try {
      fs.appendFileSync(this.currentFile, line, 'utf8');
      this._maybeRoll();
    } catch {
      // Never throw from the logger itself.
    }
  }

  _maybeRoll() {
    try {
      const stat = fs.statSync(this.currentFile);
      if (stat.size < this.maxBytes) return;
      const stamped = path.join(this.logDir, `${this._dayStamp()}-${Date.now()}.log`);
      fs.renameSync(this.currentFile, stamped);
      this.currentFile = path.join(this.logDir, `${this._dayStamp()}.log`);
      this._rotate();
    } catch {
      // ignore
    }
  }

  _rotate() {
    try {
      const files = fs.readdirSync(this.logDir)
        .filter((name) => name.endsWith('.log'))
        .map((name) => ({
          name,
          full: path.join(this.logDir, name),
          mtime: fs.statSync(path.join(this.logDir, name)).mtimeMs,
        }))
        .sort((a, b) => b.mtime - a.mtime);
      for (const file of files.slice(this.keepFiles)) {
        fs.unlinkSync(file.full);
      }
    } catch {
      // ignore
    }
  }

  debug(scope, ...args) { this._write('DEBUG', scope, formatArgs(args)); }
  info(scope, ...args) { this._write('INFO', scope, formatArgs(args)); }
  warn(scope, ...args) { this._write('WARN', scope, formatArgs(args)); }
  error(scope, ...args) { this._write('ERROR', scope, formatArgs(args)); }

  listLogFiles(limit = 5) {
    if (!this.ready) return [];
    try {
      return fs.readdirSync(this.logDir)
        .filter((name) => name.endsWith('.log'))
        .map((name) => ({
          name,
          full: path.join(this.logDir, name),
          mtime: fs.statSync(path.join(this.logDir, name)).mtimeMs,
        }))
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, limit);
    } catch {
      return [];
    }
  }

  readRecentLines(maxLines = 250) {
    const files = this.listLogFiles(3).reverse();
    const chunks = [];
    for (const file of files) {
      try {
        chunks.push(fs.readFileSync(file.full, 'utf8'));
      } catch {
        // skip
      }
    }
    const lines = chunks.join('\n').split(/\r?\n/).filter(Boolean);
    return lines.slice(-maxLines).join('\n');
  }
}

const logger = new AppLogger();

module.exports = {
  logger,
  redactText,
  FEEDBACK_EMAIL,
};
