/**
 * Finding the things in a text that somebody might not mean to hand over, and
 * writing something else in their place.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/sensitive-text.js and
 * the build copies it to <tool>/src/shared/sensitive-text.js for the tools that
 * ask for it with `js_parts = ["sensitive-text", "check-digits", ...]`.
 *
 * WHAT THIS CAN AND CANNOT KNOW
 *
 * A key from a provider that prefixes its keys is recognised, not guessed: a
 * string starting `ghp_` with thirty-six characters after it is a GitHub token.
 * A number with a check digit can be tested. Everything after that is a
 * pattern, and a name is not even that - nothing about the letters of "Lin" or
 * "Mark" says that they are a person here. So names and addresses are found
 * only where the words around them give them away (a label, a title, a street
 * and a number), every hit says how sure it is, and no caller may describe the
 * result as complete. The pages say so and ask the visitor to add what was
 * missed.
 *
 * NOTHING HERE TOUCHES THE PAGE
 *
 * Hits come back as character ranges with a `kind`, and main.js has the word
 * for each kind in its #phrases. The placeholders are the exception: `[EMAIL_1]`
 * is written into a file or a prompt that another program reads, so it is the
 * same in every language, like a file extension.
 */

import { chinaId, luhn, mod97 } from './check-digits.js';

/** Every kind of hit, in the order a list should show them: what would do the
 *  most harm first. The order is also who wins when two hits overlap. */
export const KINDS = [
  'key', 'token', 'password', 'id', 'card', 'account',
  'email', 'phone', 'address', 'name', 'user', 'ip',
];

/** What each kind is called inside a placeholder. `term` is a word the visitor
 *  added, which has no kind anybody could know. */
const LABELS = {
  key: 'PRIVATE_KEY',
  token: 'SECRET',
  password: 'PASSWORD',
  id: 'ID',
  card: 'CARD',
  account: 'ACCOUNT',
  email: 'EMAIL',
  phone: 'PHONE',
  address: 'ADDRESS',
  name: 'NAME',
  user: 'USER',
  ip: 'IP',
  term: 'PRIVATE',
};

/* --------------------------------------------------------------- the parts */

/** Tokens whose issuer put a name on the front. Joined into one expression, so
 *  a long text is walked once rather than twenty times. */
const TOKENS = [
  'sk-ant-[\\w-]{20,}',
  'sk-(?:proj-|svcacct-|admin-|or-v1-)?[\\w-]{20,}',
  'gh[pousr]_[A-Za-z0-9]{20,}',
  'github_pat_\\w{20,}',
  'gl(?:pat|dt|rt|ptt)-[\\w-]{16,}',
  'xox[abeprs]-[A-Za-z0-9-]{10,}',
  'xapp-[A-Za-z0-9-]{20,}',
  '(?:AKIA|ASIA)[A-Z0-9]{16}\\b',
  'AIza[\\w-]{35}',
  'ya29\\.[\\w-]{20,}',
  '(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}',
  'whsec_[A-Za-z0-9+/=]{20,}',
  'npm_[A-Za-z0-9]{30,}',
  'pypi-[\\w-]{40,}',
  'hf_[A-Za-z0-9]{30,}',
  'gsk_[A-Za-z0-9]{40,}',
  'xai-[A-Za-z0-9]{40,}',
  'SG\\.[\\w-]{16,}\\.[\\w-]{16,}',
  'dop_v1_[a-f0-9]{40,}',
  '\\d{8,10}:AA[\\w-]{32,}',
  'AGE-SECRET-KEY-1[A-Z0-9]{50,}',
  'eyJ[\\w-]{8,}\\.eyJ[\\w-]{8,}\\.[\\w-]{8,}',
  'https:\\/\\/hooks\\.slack\\.com\\/(?:services|workflows)\\/[\\w/-]{20,}',
  'https:\\/\\/discord(?:app)?\\.com\\/api\\/webhooks\\/\\d+\\/[\\w-]{20,}',
].join('|');

/** The words that come before a secret somebody wrote down by hand. */
const SECRET_WORD = 'pass(?:word|wd|phrase)?|pwd|secret|token|api[_-]?key|access[_-]?key'
  + '|secret[_-]?key|client[_-]?secret|private[_-]?key|account[_-]?key'
  + '|密码|口令|密钥|秘钥';
const PASSWORD_WORD = /pass|pwd|密码|口令/i;

/** What stands where a secret would go when there is not one there. */
const NOT_A_SECRET = /^(?:[$%{[(<*]|\.{2,}|process\.|os\.|env\b|self\.|this\.|null|undefined|none\b|true|false|your|example|x{3,}|changeme|redacted|placeholder|string|required|optional)/i;
const IDENTIFIER = /^[A-Za-z_$][A-Za-z_$]*(?:[.:/-][A-Za-z_$]+)*$/;

/** The hundred or so surnames that cover nearly everybody, two-character ones
 *  first so that one of those is not read as its first half. */
const SURNAME = '(?:欧阳|司马|上官|诸葛|东方|皇甫|尉迟|公孙|慕容|司徒|令狐|夏侯'
  + '|[王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖萧田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈'
  + '姚卢姜崔钟谭陆汪范金石廖贾夏韦付傅方白邹孟熊秦邱江尹薛闫阎段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤])';
const CJK = '[\\u4e00-\\u9fff]';
const AFTER_NAME = `(?=[^\\u4e00-\\u9fff]|$|电话|手机|联系|身份|先生|女士|小姐|老师|经理|住|的|在|于|和|与|是|已|将|向|请)`;
const TITLE = '(?:先生|女士|小姐|老师|经理|总监|律师|医生|教授|主任|同学|师傅)';
const ENGLISH_NAME = "\\p{Lu}[\\p{L}'’-]+(?:[ \\t]+\\p{Lu}[\\p{L}'’-]*\\.?){0,2}";
/** Part of how somebody is addressed and not of their name: with it left on,
 *  "Dear Mr Finch" gives a value that the plain name later on does not match. */
const COURTESY = 'Mr|Mrs|Ms|Miss|Dr|Prof';
const STREET = 'Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Boulevard|Blvd|Court|Ct|Way|Place|Pl|Square|Sq|Terrace|Close|Crescent|Highway|Hwy';

/** Endings that make `icon@2x.png` a file and not an address. */
const FILE_ENDING = /\.(?:png|jpe?g|gif|webp|svg|avif|css|js|mjs|ts|tsx|json|html?|md|map|lock)$/i;

/** Folder names under /Users and /home that are not a person. */
const NOBODY = /^(?:shared|public|default|all|runner|user|username|users|me|you|name|root|node|app|ubuntu|vscode|codespace|vercel|circleci|<.*|\$.*|%.*|\.+)$/i;

/**
 * The finders. In each, everything the pattern matches before the thing itself
 * is the first group, and the thing is the second; a pattern with no groups is
 * the thing entire. Written that way round, rather than with a lookbehind over
 * a label, because the label is variable and long.
 *
 * `sure` is false, or a test, where the pattern is a guess. A caller decides
 * what to do with a guess; it must not hide one.
 */
const FINDERS = [
  {
    kind: 'key',
    pattern: /-----BEGIN [A-Z ]{0,30}PRIVATE KEY(?: BLOCK)?-----(?:[\w+/=\s\\:,.-]{40,12000}?-----END [A-Z ]{0,30}PRIVATE KEY(?: BLOCK)?-----|(?:[\s\\nr]*[A-Za-z0-9+/=]{40,})+)/g,
  },
  { kind: 'token', pattern: new RegExp(`(?<![A-Za-z0-9])(?:${TOKENS})`, 'g'), confirm: (value) => /\d/.test(value) },
  {
    kind: 'token',
    pattern: /(\b(?:Bearer|Basic)\s+)([A-Za-z0-9._~+/-]{16,}={0,2})/g,
    confirm: (value) => /\d/.test(value) || /[A-Z].*[a-z].*[A-Z]/.test(value),
  },
  {
    kind: 'password',
    pattern: /([a-z][a-z0-9+.-]{1,20}:\/\/[^\s:@/"'\\]{0,80}:)([^\s@/"'\\]{3,200})(?=@)/gi,
    confirm: (value) => !NOT_A_SECRET.test(value),
  },
  {
    kind: 'password',
    pattern: new RegExp(`((?:${SECRET_WORD})["'\\\\]{0,4}\\s{0,3}(?:[:=：]|是|为)\\s{0,3}["'\\\\]{0,4})([^\\s"'\`\\\\,;，。；、)}\\]<>]{6,200})`, 'gi'),
    confirm: (value, lead) => {
      if (NOT_A_SECRET.test(value) || /[({]/.test(value)) return false;
      if (PASSWORD_WORD.test(lead)) return true;
      // `token: tokenizer` and `api_key = settings.key` are code talking about
      // a secret. A secret with no digit in it anywhere is rare enough that
      // the word "password" has to be the one vouching for it.
      return !IDENTIFIER.test(value) && !/^[\d.]+$/.test(value);
    },
    sure: (value) => !IDENTIFIER.test(value),
  },
  { kind: 'id', pattern: /(?<![\dA-Za-z])\d{17}[\dXx](?![\dA-Za-z])/g, confirm: chinaId },
  {
    kind: 'id',
    pattern: /(?<![\dA-Za-z-])(?!000|666|9\d\d)\d{3}-(?!00)\d{2}-(?!0000)\d{4}(?![\dA-Za-z-])/g,
  },
  {
    kind: 'id',
    pattern: /\b[A-CEGHJ-PR-TW-Z]{2} ?\d{2} ?\d{2} ?\d{2} ?[A-D]\b/g,
  },
  {
    kind: 'card',
    // Cards start with a digit from 2 to 6. A clock in milliseconds starts
    // with a 1, is thirteen digits long, and passes the check digit one time
    // in ten, which in a log is once a screen.
    pattern: /(?<![\d.-])[2-6](?:[ -]?\d){12,18}(?![\d-]|\.\d)/g,
    confirm: (value) => luhn(value.replace(/\D/g, '')),
  },
  {
    kind: 'account',
    pattern: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g,
    confirm: (value) => mod97(value.replace(/\s/g, '')),
  },
  {
    kind: 'account',
    pattern: /((?:账号|帐号|账户|卡号|account(?: number| no\.?)?)\s*[:：#]?\s*)(\d[\d -]{5,30}\d)(?!\d)/gi,
  },
  {
    kind: 'email',
    pattern: /[\p{L}\p{N}._%+-]{1,64}@[\p{L}\p{N}.-]{1,190}\.\p{L}{2,}/gu,
    confirm: (value) => !FILE_ENDING.test(value) && !/^git@|^noreply@anthropic\.com$/i.test(value),
  },
  {
    kind: 'phone',
    // A mainland mobile, with or without its country code.
    pattern: /(?<![\d.A-Za-z_-])(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?![\dA-Za-z_-]|\.\d)/g,
  },
  {
    kind: 'phone',
    pattern: /(?<![\w+])\+[1-9]\d{0,2}[ .-]?(?:\(\d{1,4}\)[ .-]?)?\d{2,5}(?:[ .-]?\d{2,5}){1,4}(?!\d)/g,
    confirm: (value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 9 && digits <= 15;
    },
  },
  {
    kind: 'phone',
    pattern: /(?<![\w.+-])(?:\(\d{3}\) ?|\d{3}[ .-])\d{3}[.-]\d{4}(?![\w-]|\.\d)|(?<![\w.+-])0\d{2,3}-\d{7,8}(?![\w-])|(?<![\w.+-])0\d{2,4} \d{3,4} \d{3,4}(?![\w-])/g,
    sure: false,
  },
  {
    kind: 'address',
    pattern: new RegExp(`${CJK}{2,24}(?:路|街|大道|巷|弄|胡同|村|小区|花园|公寓|大厦|苑)${CJK}{0,8}[0-9０-９]{1,5}(?:[-－][0-9]{1,4})?(?:号楼|号|弄|栋|幢|座|室)(?:[0-9A-Za-z一二三四五六七八九十-]{1,5}(?:号楼|栋|幢|座|单元|层|楼|室|号|房)){0,4}`, 'g'),
    trim: (value) => value.match(/^.*?(?:住在|住址是?|地址是?为?|位于|寄到|寄往|送到|送至|来自)/)?.[0].length ?? 0,
    sure: false,
  },
  {
    kind: 'address',
    pattern: new RegExp(`(?<![\\w.])\\d{1,5}[A-Za-z]?[ \\t]+(?:\\p{Lu}[\\p{L}'.-]*[ \\t]+){1,4}(?:${STREET})\\b\\.?(?:,?[ \\t]+(?:Apt|Suite|Unit|Flat|#)\\.?[ \\t]*\\w{1,6})?`, 'gu'),
    sure: false,
  },
  {
    kind: 'name',
    pattern: new RegExp(`((?:姓名|联系人|收件人|收货人|甲方|乙方|代表人|户名|我叫|患者|客户|申请人|经办人|承租人|出租人)(?:是|为)?\\s*[:：]?\\s*)(${SURNAME}${CJK}{1,2}?)${AFTER_NAME}`, 'g'),
    sure: false,
  },
  { kind: 'name', pattern: new RegExp(`${SURNAME}${CJK}{0,2}?(?=${TITLE})`, 'g'), sure: false },
  {
    kind: 'name',
    pattern: new RegExp(`(\\b(?:${COURTESY})\\b\\.?[ \\t]+)(${ENGLISH_NAME})`, 'gu'),
    sure: false,
  },
  {
    kind: 'name',
    pattern: new RegExp(`((?:\\b(?:(?:[Ff]ull |[Ff]irst |[Ll]ast )?[Nn]ame|Contact|Attn|Patient|Customer|Client|Tenant|Landlord|Employee|Signed(?: by)?)[ \\t]*:[ \\t]*|\\b(?:Dear|[Mm]y name is|I am|I'm)[ \\t]+|\\b(?:[Rr]egards|Sincerely|Thanks|Best|Cheers),\\s{1,4})(?:(?:${COURTESY})\\b\\.?[ \\t]+)?)(${ENGLISH_NAME})`, 'gu'),
    confirm: (value) => !/^(?:Sir|Madam|All|Team|Customer|Claude|Hiring|Sirs|The|Not|Using|Ready|Sure|Sorry)\b/.test(value),
    sure: false,
  },
  {
    kind: 'user',
    // The account name in a path, which is a person's name more often than not.
    raw: true,
    contextual: true,
    pattern: /((?:\/(?:Users|home)\/|\b[A-Za-z]:(?:\\+|\/)Users(?:\\+|\/)|\/(?:mnt\/)?[a-z]\/Users\/))([^\\/\s"'`:*?<>|,;)\]]{1,40})/gi,
    confirm: (value) => !NOBODY.test(value),
  },
  {
    kind: 'user',
    // The same path as Claude Code folds it into a folder name.
    raw: true,
    contextual: true,
    pattern: /((?:^|[\\/\s"'`]|\b[A-Za-z]-)-(?:Users|home)-)([A-Za-z0-9_.]{1,40})(?=-)/g,
    confirm: (value) => !NOBODY.test(value),
  },
  {
    kind: 'ip',
    pattern: /(?<![\w.-])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\w-]|\.\d)/g,
    confirm: (value) => !/^(?:0\.|127\.|255\.)/.test(value) && !/^(?:1\.1\.1\.1|8\.8\.[48]\.[48])$/.test(value),
    // An address inside a private network says very little to anybody outside it,
    // and four small numbers are as likely to be a version.
    sure: (value) => !/^(?:10|192\.168|172\.(?:1[6-9]|2\d|3[01]))\.|^\d\.\d\.\d\.\d$/.test(value),
  },
];

/* ---------------------------------------------------------------- the search */

/**
 * The same text, the same length, with what cannot hold a hit blanked out.
 *
 * Two things are. An escaped line break - a backslash and an `n`, which is
 * what a new line looks like in JSON held inside JSON - is letters to a
 * pattern, so `\n13800138000` reads as a word beginning with n and the number
 * is missed. And a kilobyte of unbroken base64 is a picture: nothing in it can
 * be read by a person, and every pattern above would crawl along it.
 */
function readable(text) {
  return text
    .replace(/\\(?:\\|[nrt])/g, (pair) => (pair === '\\\\' ? pair : '  '))
    .replace(/[A-Za-z0-9+/=]{1024,}/g, (run) => ' '.repeat(run.length));
}

const rank = (kind) => {
  const at = KINDS.indexOf(kind);
  return at < 0 ? -1 : at;
};

/**
 * @typedef {object} Hit
 * @property {number} from
 * @property {number} to
 * @property {string} kind   one of KINDS, or `term`
 * @property {string} value  the characters themselves
 * @property {boolean} sure  false where the pattern is a guess
 * @property {boolean} contextual  true where the value means nothing away from
 *   where it was found: an account name in a path may be an ordinary word
 */

/**
 * Everything in `text` that a finder recognises, left to right, with no two
 * hits overlapping.
 *
 * @param {string} text
 * @param {{kinds?: Iterable<string>}} [options]
 * @returns {Hit[]}
 */
export function findSensitive(text, { kinds = KINDS } = {}) {
  const wanted = new Set(kinds);
  const shown = readable(text);
  const found = [];

  for (const finder of FINDERS) {
    if (!wanted.has(finder.kind)) continue;
    for (const match of (finder.raw ? text : shown).matchAll(finder.pattern)) {
      const lead = match[2] === undefined ? '' : match[1];
      let value = match[2] ?? match[0];
      let from = match.index + lead.length;
      const cut = finder.trim?.(value) ?? 0;
      from += cut;
      value = value.slice(cut).replace(/[\s.,;:]+$/, '');
      if (!value) continue;
      if (finder.confirm && !finder.confirm(value, lead)) continue;
      const sure = typeof finder.sure === 'function' ? finder.sure(value) : finder.sure !== false;
      found.push({
        from,
        to: from + value.length,
        kind: finder.kind,
        value: text.slice(from, from + value.length),
        sure,
        contextual: finder.contextual === true,
      });
    }
  }
  return settle(found);
}

/** One hit per stretch of text. The more harmful kind wins, then the longer. */
export function settle(hits) {
  const ordered = [...hits].sort((a, b) => rank(a.kind) - rank(b.kind)
    || (b.to - b.from) - (a.to - a.from) || a.from - b.from);
  // Kept in order of position, so that each newcomer is compared with its two
  // neighbours and not with everything: a pasted log can hold ten thousand.
  const kept = [];
  for (const hit of ordered) {
    let low = 0;
    let high = kept.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (kept[middle].from < hit.from) low = middle + 1;
      else high = middle;
    }
    if (low > 0 && kept[low - 1].to > hit.from) continue;
    if (low < kept.length && kept[low].from < hit.to) continue;
    kept.splice(low, 0, hit);
  }
  return kept;
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WORDISH = /[A-Za-z0-9_]/;

/** A value as it looks inside JSON, and inside JSON whose writer kept to ASCII.
 *  A tool call's arguments are JSON held in a string, so a name somebody typed
 *  can be in the file as six characters per letter. */
function spellings(value) {
  const escaped = JSON.stringify(value).slice(1, -1);
  const ascii = escaped.replace(/[\u0080-\uffff]/g,
    (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return [...new Set([value, escaped, ascii])];
}

/**
 * A search for exact values, wherever they are.
 *
 * Once a password has been recognised beside the word "password", the same
 * characters forty lines later are the same password. A value that begins or
 * ends in a Latin letter or a digit has to stand alone at that end, so that
 * taking out "Lin" does not take the middle out of "blinking"; Chinese puts no
 * space between words, so there is no such edge to ask for there.
 *
 * @param {Iterable<{value: string, kind: string}>} values
 * @returns {(text: string) => Hit[]}
 */
export function valueFinder(values) {
  const owner = new Map();
  for (const entry of values) {
    for (const spelling of spellings(entry.value)) {
      if (spelling && !owner.has(spelling)) owner.set(spelling, entry);
    }
  }
  if (!owner.size) return () => [];

  const search = new RegExp([...owner.keys()]
    .sort((a, b) => b.length - a.length)
    .map((value) => `${WORDISH.test(value[0]) ? '(?<![A-Za-z0-9])' : ''}${escapeRegExp(value)}${
      WORDISH.test(value[value.length - 1]) ? '(?![A-Za-z0-9])' : ''}`)
    .join('|'), 'g');

  return (text) => Array.from(text.matchAll(search), (match) => ({
    from: match.index,
    to: match.index + match[0].length,
    kind: owner.get(match[0]).kind,
    value: owner.get(match[0]).value,
    sure: true,
    contextual: false,
  }));
}

/**
 * Hands out one placeholder per distinct value and remembers which.
 *
 * The same address is `[EMAIL_1]` every time it appears, so that whoever reads
 * the result can still tell two people apart - which a row of black boxes
 * would not let them do.
 */
export function placeholders() {
  const given = new Map();
  const counts = new Map();
  return {
    /** @returns {string} the placeholder for this value, the same one each time */
    for(kind, value) {
      const id = `${kind}\n${value}`;
      if (!given.has(id)) {
        const next = (counts.get(kind) ?? 0) + 1;
        counts.set(kind, next);
        given.set(id, { placeholder: `[${LABELS[kind] ?? LABELS.term}_${next}]`, kind, value });
      }
      return given.get(id).placeholder;
    },
    /** @returns {{placeholder: string, kind: string, value: string}[]} */
    list: () => [...given.values()],
  };
}

/** `text` with each hit written over by what `write` returns for it. */
export function replaceHits(text, hits, write) {
  let out = '';
  let at = 0;
  for (const hit of hits) {
    out += text.slice(at, hit.from) + write(hit);
    at = hit.to;
  }
  return out + text.slice(at);
}
