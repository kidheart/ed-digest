const DOMAIN_CONCEPTS = [
  {
    key: 'lab',
    variants: ['applied class', 'applied classes', 'practical class', 'practical classes', 'practical', 'practicals', 'tutorial class', 'tutorial classes', 'tutorial session', 'tutorial sessions', 'laboratory', 'laboratories', 'labs', 'lab', '实验课', '實驗課', '实践课', '實踐課', '实验室', '實驗室'],
  },
  {
    key: 'assignment',
    variants: ['assignments', 'assignment', 'assessments', 'assessment', 'coursework', '作业', '作業', '考核'],
  },
  {
    key: 'exam',
    variants: ['examinations', 'examination', 'exams', 'exam', 'quizzes', 'quiz', 'tests', 'test', '考试', '考試', '测验', '測驗'],
  },
  {
    key: 'deadline',
    variants: ['deadlines', 'deadline', 'due date', 'due dates', '截止日期', '截止时间', '截止時間', '截止', '到期'],
  },
  {
    key: 'submission',
    variants: ['submissions', 'submission', 'submitted', 'submitting', 'submit', 'uploads', 'uploaded', 'uploading', 'upload', '提交', '上交', '上传', '上傳'],
  },
  {
    key: 'late-submission',
    variants: ['late submissions', 'late submission', 'submit late', 'submitted late', 'extension', 'extensions', 'special consideration', '迟交', '遲交', '晚交', '延期', '宽限', '寬限'],
  },
  {
    key: 'lecture',
    variants: ['lectures', 'lecture', '讲座', '講座', '大课', '大課'],
  },
  {
    key: 'recording',
    variants: ['recordings', 'recording', 'recorded', '录播', '錄播', '录像', '錄像', '回放'],
  },
  {
    key: 'grade',
    variants: ['grades', 'grade', 'marks', 'mark', 'scores', 'score', '成绩', '成績', '分数', '分數'],
  },
  {
    key: 'group',
    variants: ['group members', 'group member', 'groups', 'group', 'team members', 'team member', 'teams', 'team', '组队', '組隊', '小组', '小組', '队友', '隊友'],
  },
  {
    key: 'competition',
    variants: ['competitions', 'competition', 'kaggle', '竞赛', '競賽', '比赛', '比賽'],
  },
  {
    key: 'staff',
    variants: ['teaching staff', 'lecturers', 'lecturer', 'tutors', 'tutor', 'instructors', 'instructor', '老师', '老師', '讲师', '講師', '教学人员', '教學人員'],
  },
];

const ENGLISH_STOP_WORDS = new Set([
  'a', 'about', 'an', 'and', 'are', 'can', 'could', 'do', 'does', 'for', 'from',
  'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on', 'please', 'should',
  'the', 'there', 'this', 'to', 'us', 'we', 'what', 'when', 'where', 'which',
  'who', 'why', 'will', 'with', 'would',
]);

const ENGLISH_ACTION_QUERY_WORDS = new Set([
  'doing', 'happen', 'happens', 'happening', 'need', 'needed', 'needs', 'prepare',
  'preparing', 'require', 'required', 'requires', 'requirements', 'task', 'tasks',
]);

const QUESTION_PATTERNS = [
  /请问|請問|我想知道|我想问|我想問|想知道|想问|想問|告诉我|告訴我/g,
  /需要做些什么|需要做些什麼|需要做什么|需要做什麼|要做些什么|要做些什麼|要做什么|要做什麼|该做些什么|該做些什麼|该做什么|該做什麼/g,
  /应该怎么办|應該怎麼辦|怎么办|怎麼辦|应该怎么做|應該怎麼做|怎么做|怎麼做|如何做|如何/g,
  /是什么|是什麼|有什么|有什麼|有没有|有沒有|是否|哪些|什么|什麼|相关|相關|关于|關於/g,
  /[吗嗎呢呀啊？?]/g,
];

const ACTION_INTENT_PATTERNS = [
  /需要做些什么|需要做些什麼|需要做什么|需要做什麼|要做些什么|要做些什麼|要做什么|要做什麼|该做些什么|該做些什麼|该做什么|該做什麼|怎么办|怎麼辦|怎么做|怎麼做|如何/,
  /(?:要|需要|应该|應該|该|該).{0,4}(?:做|准备|準備|完成|提交|参加|參加|带|帶|安装|安裝|学习|學習).{0,4}(?:什么|什麼|哪些)?/,
  /\b(?:what|how)\b.{0,30}\b(?:do|doing|prepare|complete|submit|start|join|attend|need|should)\b/i,
  /\bwhat\b.{0,20}\b(?:happen|happens|happening|requirements?|tasks?)\b/i,
  /\b(?:what|which)\b.{0,20}\b(?:steps?|tasks?|requirements?)\b/i,
];

const ACTION_TERMS = [
  '必须', '必須', '需要', '应当', '應當', '应该', '應該', '请', '請', '进行', '進行',
  '准备', '準備', '安装', '安裝', '练习', '練習', '步骤', '步驟', '前往', '参加', '參加',
  '预习', '預習', '完成', '加入', '注册', '註冊', '启用', '啟用', '提交', '上传', '上傳',
  '内容', '內容', '涵盖', '涵蓋', '演示', '示范', '示範', '构建', '構建',
  'must', 'need', 'needs', 'needed', 'should', 'prepare', 'install', 'practice', 'steps',
  'attend', 'complete', 'join', 'register', 'enable', 'submit', 'upload', 'cover', 'covers',
  'demonstrate', 'demonstrates', 'build', 'builds',
];

const FIELD_WEIGHTS = {
  title: 9,
  oneLine: 7,
  changeSummary: 7,
  actions: 10,
  details: 8,
  evidence: 4,
};

function normalizeText(value) {
  return String(value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isLatinVariant(value) {
  return /^[a-z0-9][a-z0-9 ._+#/-]*$/i.test(value);
}

function containsVariant(text, variant) {
  const normalizedText = normalizeText(text);
  const normalizedVariant = normalizeText(variant);
  if (!normalizedText || !normalizedVariant) return false;
  if (!isLatinVariant(normalizedVariant)) return normalizedText.includes(normalizedVariant);
  const phrase = escapeRegExp(normalizedVariant).replace(/\\ /g, '\\s+');
  return new RegExp(`(?:^|[^a-z0-9])${phrase}(?=$|[^a-z0-9])`, 'i').test(normalizedText);
}

function removeVariant(text, variant) {
  if (!text) return '';
  const normalizedVariant = normalizeText(variant);
  if (isLatinVariant(normalizedVariant)) {
    const phrase = escapeRegExp(normalizedVariant).replace(/\\ /g, '\\s+');
    return text.replace(new RegExp(`(?:^|[^a-z0-9])${phrase}(?=$|[^a-z0-9])`, 'gi'), ' ');
  }
  return text.split(normalizedVariant).join(' ');
}

function queryConcept(key, variants, source) {
  return { key, variants: [...new Set(variants.map(normalizeText).filter(Boolean))], source };
}

function buildSearchQuery(query) {
  const normalized = normalizeText(query);
  if (!normalized) return { raw: '', concepts: [], actionIntent: false };
  const actionIntent = ACTION_INTENT_PATTERNS.some((pattern) => pattern.test(normalized));
  const concepts = [];
  let remaining = normalized;

  for (const concept of DOMAIN_CONCEPTS) {
    const matchedVariants = concept.variants.filter((variant) => containsVariant(normalized, variant));
    if (!matchedVariants.length) continue;
    concepts.push(queryConcept(concept.key, concept.variants, matchedVariants[0]));
    for (const variant of matchedVariants.sort((a, b) => b.length - a.length)) {
      remaining = removeVariant(remaining, variant);
    }
  }

  for (const pattern of QUESTION_PATTERNS) remaining = remaining.replace(pattern, ' ');

  const latinTokens = remaining.match(/[a-z0-9][a-z0-9_+#.-]*/gi) || [];
  for (const token of latinTokens) {
    const normalizedToken = normalizeText(token);
    if (
      normalizedToken.length < 2 ||
      ENGLISH_STOP_WORDS.has(normalizedToken) ||
      (actionIntent && ENGLISH_ACTION_QUERY_WORDS.has(normalizedToken))
    ) continue;
    concepts.push(queryConcept(`term:${normalizedToken}`, [normalizedToken], normalizedToken));
  }

  const chineseChunks = remaining.match(/[\p{Script=Han}]{2,}/gu) || [];
  for (const chunk of chineseChunks) {
    // Keep a meaningful phrase intact; also add overlapping bigrams as alternatives
    // inside the same concept so natural Chinese queries need not be verbatim.
    const variants = [chunk];
    if (chunk.length > 2) {
      for (let index = 0; index < chunk.length - 1; index += 1) variants.push(chunk.slice(index, index + 2));
    }
    concepts.push(queryConcept(`term:${chunk}`, variants, chunk));
  }

  const unique = new Map();
  for (const concept of concepts) {
    if (!unique.has(concept.key)) unique.set(concept.key, concept);
  }
  return { raw: normalized, concepts: [...unique.values()], actionIntent };
}

function documentFields(thread) {
  return {
    title: [thread.title],
    oneLine: [thread.oneLine],
    changeSummary: [thread.changeSummary],
    actions: (thread.actions || []).flatMap((action) => [action.title, action.details]),
    details: thread.details || [],
    evidence: (thread.evidence || []).map((item) => item.quote),
  };
}

function countActionTerms(text) {
  return ACTION_TERMS.reduce((count, term) => count + (containsVariant(text, term) ? 1 : 0), 0);
}

function scoreDocument(thread, parsedQuery) {
  if (!parsedQuery?.concepts?.length) return null;
  const fields = documentFields(thread);
  const matches = [];

  for (const concept of parsedQuery.concepts) {
    const fieldMatches = [];
    for (const [field, values] of Object.entries(fields)) {
      for (const value of values.filter(Boolean)) {
        const variant = concept.variants.find((candidate) => containsVariant(value, candidate));
        if (!variant) continue;
        fieldMatches.push({
          field,
          value: String(value),
          variant,
          weight: FIELD_WEIGHTS[field],
        });
      }
    }
    if (fieldMatches.length) matches.push({ concept, fieldMatches });
  }

  const minimumMatches = Math.max(1, Math.ceil(parsedQuery.concepts.length * 0.6));
  if (matches.length < minimumMatches) return null;

  let score = 0;
  for (const match of matches) {
    const weights = match.fieldMatches.map((item) => item.weight).sort((a, b) => b - a);
    score += weights[0] + weights.slice(1, 4).reduce((sum, weight) => sum + weight * 0.25, 0);
  }
  const coverage = matches.length / parsedQuery.concepts.length;
  score += matches.length * 4 + (coverage === 1 ? 4 : 0);

  let bestSnippet = '';
  let bestSnippetScore = -1;
  if (parsedQuery.actionIntent) {
    for (const [field, values] of Object.entries(fields)) {
      for (const value of values.filter(Boolean)) {
        const matchesCoreConcept = parsedQuery.concepts.some((concept) =>
          concept.variants.some((variant) => containsVariant(value, variant)));
        if (!matchesCoreConcept) continue;
        const actionTerms = countActionTerms(value);
        if (!actionTerms) continue;
        const snippetScore = FIELD_WEIGHTS[field] + Math.min(12, actionTerms * 2);
        if (snippetScore > bestSnippetScore) {
          bestSnippetScore = snippetScore;
          bestSnippet = String(value);
        }
      }
    }
    if (bestSnippetScore > 0) score += Math.min(12, bestSnippetScore - 4);
  }

  if (!bestSnippet) {
    const candidates = matches.flatMap((match) => match.fieldMatches);
    candidates.sort((a, b) => b.weight - a.weight);
    bestSnippet = candidates[0]?.value || '';
  }

  return {
    score: Math.round(score * 100) / 100,
    matchedTerms: matches.map((match) => match.concept.source),
    matchedFields: [...new Set(matches.flatMap((match) => match.fieldMatches.map((item) => item.field)))],
    bestSnippet,
    actionIntent: parsedQuery.actionIntent,
  };
}

module.exports = {
  buildSearchQuery,
  containsVariant,
  normalizeText,
  scoreDocument,
};
