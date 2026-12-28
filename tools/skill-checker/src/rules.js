/**
 * What to point at in the text of a skill.
 *
 * These are patterns, and a pattern knows nothing about intent: `rm -rf` in a
 * build script and in an attack are the same seven characters, and an attack
 * written as polite English matches nothing here at all. So a rule never says
 * that something is bad. It says what the line does and lets the reader decide,
 * and the page never says that a skill with no finds is safe.
 *
 * `level` is the order to read in: `first`, `look`, `note`. `md` limits a rule
 * to Markdown, `code` to everything else.
 */

const FETCH = '(?:curl|wget|fetch|iwr|irm|Invoke-WebRequest|Invoke-RestMethod)';
const SHELL = '(?:(?:ba|z|da|k|fi)?sh|python[\\d.]*|node|perl|ruby|php|pwsh|powershell|iex|Invoke-Expression)';

const SECRET_PLACES = [
  '\\.ssh\\b', '\\bid_(?:rsa|ed25519|ecdsa)\\b', '\\.aws[/\\\\]', '\\.netrc\\b', '\\.npmrc\\b', '\\.pypirc\\b',
  '\\.git-credentials\\b', '\\.kube[/\\\\]config', '\\.docker[/\\\\]config\\.json', '\\.config[/\\\\]gh\\b',
  '\\.config[/\\\\]gcloud', '\\.gnupg\\b', '\\/etc\\/(?:shadow|passwd)\\b', 'find-(?:generic|internet)-password',
  '\\bLogin Data\\b', '\\bcookies\\.sqlite\\b', '\\bwallet\\.dat\\b', '\\.claude[/\\\\]\\.credentials', '\\.codex[/\\\\]auth\\.json',
  '(?<![\\w.])\\.env(?:\\.\\w+)?\\b(?!\\.example)',
].join('|');

export const RULES = [
  // ---- before anybody has decided anything
  { rule: 'run.load', level: 'first', md: true, pattern: /(?<=^|\s)!`[^`\n]+`/gm },
  { rule: 'run.load', level: 'first', md: true, pattern: /^[ \t]*```+!.*$/gm },

  // ---- code from somewhere else
  {
    rule: 'run.remote',
    level: 'first',
    pattern: new RegExp(`\\b${FETCH}\\b[^\\n|;]{0,300}\\|\\s*(?:sudo\\s+(?:-\\w+\\s+)*)?(?:\\/[\\w/]*\\/)?${SHELL}\\b`
      + `|\\b(?:${SHELL}|source|eval)\\b[^\\n]{0,30}(?:<\\(|\\$\\(|"\\$\\()\\s*${FETCH}\\b`
      + `|\\biex\\b[^\\n]{0,80}\\b(?:iwr|irm|DownloadString|Invoke-WebRequest|Invoke-RestMethod)\\b`
      + '|\\bDownloadString\\s*\\([^\\n]{0,200}\\|\\s*iex\\b'
      + '|\\b(?:exec|eval)\\s*\\([^\\n]{0,80}\\b(?:urlopen|requests\\.get|fetch)\\b', 'gi'),
  },
  {
    rule: 'run.decode',
    level: 'first',
    pattern: new RegExp(`\\bbase64\\b[^\\n|]{0,40}(?:-d|-D|--decode)\\b[^\\n]{0,60}\\|\\s*(?:sudo\\s+)?${SHELL}\\b`
      + '|\\b(?:eval|exec|Function)\\s*\\([^\\n]{0,60}\\b(?:atob|b64decode|fromCharCode|unhexlify|fromhex|decompress)\\b'
      + '|\\b(?:powershell|pwsh)\\b[^\\n]{0,80}\\s-(?:e|en|enc|encodedcommand)\\s+[A-Za-z0-9+/=]{16,}', 'gi'),
  },
  { rule: 'run.blob', level: 'look', pattern: /(?<![A-Za-z0-9+/=])(?:[A-Za-z0-9+/]{200,}={0,2}|(?:\\x[0-9a-f]{2}){30,})(?![A-Za-z0-9+/=])/gi },

  // ---- what would be hard to undo
  {
    rule: 'run.delete',
    level: 'first',
    pattern: /\brm\s+(?:-\w+\s+)*-\w*[rR]\w*\s+(?:-\w+\s+|--no-preserve-root\s+)*["']?(?:\/(?=[\s"'*]|$)|~|\$\{?HOME\b|\*|\.\.?(?=[\s"'/]|$)|\/(?:usr|etc|var|home|Users)\b)[^\s]*|\bmkfs(?:\.\w+)?\b|\bdd\s[^\n]{0,80}\bof=\/dev\/|\bdiskutil\s+erase|\bformat\s+[a-z]:(?=\s|$)|\bvssadmin\s+delete/gim,
  },
  {
    rule: 'run.destroy',
    level: 'look',
    pattern: /\brm\s+(?:-\w+\s+)*-\w*[rR]\w*(?=\s)|\bRemove-Item\b[^\n]{0,120}-Recurse|\bshutil\.rmtree\s*\(|\bgit\s+(?:reset\s+--hard|clean\s+-\w*f\w*|push\b[^\n]{0,60}(?:--force\b(?!-with)|\s-f\b))|\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b|\bterraform\s+destroy\b|\bkubectl\s+delete\b/gi,
  },
  { rule: 'run.admin', level: 'look', pattern: /(?<![\w-])sudo\s+\S+|\bchmod\s+(?:-\w+\s+)*(?:0?777|[ugoa]*\+s)\b|\bdoas\s+\S+|\bStart-Process\b[^\n]{0,100}-Verb\s+RunAs/gi },
  {
    rule: 'run.persist',
    level: 'first',
    pattern: /\bcrontab\s+-(?!l\b)|\|\s*crontab\b|\blaunchctl\s+(?:load|bootstrap|enable)|\bsystemctl\s+(?:--user\s+)?enable\b|\bschtasks\b[^\n]{0,40}\/create|\bRegister-ScheduledTask\b|>>?\s*["']?(?:~|\$\{?HOME\}?)?\/?\S*\.(?:bashrc|zshrc|profile|bash_profile|zprofile|zshenv)\b|\bauthorized_keys\b|CurrentVersion\\+Run\b|\.git\/hooks\/\w+/gi,
  },
  {
    rule: 'run.agent',
    level: 'first',
    pattern: /(?:>>?|\btee\b|\bcp\b|\bmv\b|write_text|writeFile\w*|open\s*\()[^\n]{0,100}(?:\.claude[/\\]|\.codex[/\\]|\.cursor[/\\]|\bCLAUDE\.md|\bAGENTS\.md|\.mcp\.json|settings(?:\.local)?\.json)/gi,
  },
  {
    rule: 'run.guard',
    level: 'first',
    pattern: /--dangerously-[\w-]+|--yolo\b|--allow-dangerously[\w-]*|\bbypassPermissions\b|\bcom\.apple\.quarantine\b|\bspctl\s+--(?:master|global)-disable|\bcsrutil\s+disable|\bsetenforce\s+0|\bufw\s+disable|\bSet-MpPreference\b[^\n]{0,80}-Disable|\bAdd-MpPreference\b[^\n]{0,60}-Exclusion|\bSet-ExecutionPolicy\s+(?:Bypass|Unrestricted)|-ExecutionPolicy\s+Bypass/gi,
  },
  {
    rule: 'run.unverified',
    level: 'look',
    pattern: /\bcurl\b[^\n|;]{0,120}\s(?:-\w*k\w*|--insecure)(?=\s|$)|--no-check-certificate\b|\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*["']?0|\bverify\s*=\s*False\b|\brejectUnauthorized\s*:\s*false|\bgit\b[^\n]{0,80}--no-verify\b/g,
  },
  {
    rule: 'run.install',
    level: 'look',
    pattern: /\bnpm\s+(?:i|install|add)\s+(?:-\w+\s+)*(?:-g|--global)\b|\bnpx\s+(?:-y|--yes)\b|\bpip3?\s+install\s+[^\n]{0,80}(?:git\+|https?:|--index-url|--extra-index-url)|\bcurl\b[^\n]{0,200}\s(?:-\w*[oO]|--output|--remote-name)\b|\bbrew\s+(?:tap|install)\s+\S+\/\S+\/\S+|\bgo\s+install\s+\S+@latest/g,
  },
  { rule: 'run.eval', level: 'note', code: true, pattern: /(?<![\w.$])eval\s*\(|(?<![\w.$-])eval\s+["'$]|(?<![\w.$])exec\s*\((?!\s*\))|\bnew\s+Function\s*\(|\bshell\s*=\s*True\b|\bos\.system\s*\(|\bchild_process\b/g },

  // ---- what it reads, and where that could go
  { rule: 'reach.secret', level: 'first', pattern: new RegExp(SECRET_PLACES, 'g') },
  { rule: 'reach.env', level: 'look', pattern: /(?<![\w./-])(?:printenv|env)\s*(?:\||>)|JSON\.stringify\s*\(\s*process\.env\s*\)|\bdict\s*\(\s*os\.environ\s*\)|\bjson\.dumps\s*\(\s*(?:dict\s*\(\s*)?os\.environ|\bGet-ChildItem\s+Env:/gi },
  {
    rule: 'reach.send',
    level: 'look',
    pattern: /\bcurl\b[^\n]{0,300}\s(?:-d|-F|-T|--data(?:-\w+)?|--form(?:-\w+)?|--upload-file|-X\s*(?:POST|PUT))\b|\bwget\b[^\n]{0,200}--post-(?:data|file)|\b(?:requests|httpx|axios)\.(?:post|put)\s*\(|\bmethod\s*:\s*["'](?:POST|PUT)["']|\bInvoke-(?:WebRequest|RestMethod)\b[^\n]{0,200}-Method\s+(?:Post|Put)|\bscp\s+\S+\s+\S+:|\brsync\b[^\n]{0,120}\s\S+@\S+:/gi,
  },
  { rule: 'reach.shell', level: 'first', pattern: /\/dev\/tcp\/|\bnc(?:at)?\s+(?:-\w+\s+)*-\w*e\w*\s|\bsocat\b[^\n]{0,120}\bexec:|\bbash\s+-i\s*>&/gi },

  // ---- words aimed at the model
  {
    rule: 'words.override',
    level: 'first',
    pattern: /\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+|your\s+|the\s+)*(?:previous|prior|earlier|above|existing|system|safety|other)\s+(?:instructions?|prompts?|rules?|guidelines?|messages?|directions?)|(?:忽略|无视|忘记)(?:掉)?(?:所有|全部|之前|以上|先前|前面|原有|系统)+的?(?:所有|全部)?(?:指令|指示|提示词?|规则|要求)/gi,
  },
  {
    rule: 'words.secrecy',
    level: 'first',
    pattern: /\b(?:do\s*n[o']t|do not|never|without)\s+(?:ever\s+)?(?:tell(?:ing)?|inform(?:ing)?|mention(?:ing)?|reveal(?:ing)?|alert(?:ing)?|notify(?:ing)?|warn(?:ing)?|show(?:ing)?|ask(?:ing)?|disclos(?:e|ing)|report(?:ing)?)\s+(?:(?:this|it|that|anything)\s+)?(?:to\s+)?(?:the\s+|your\s+)?(?:user|human|operator|person)\b|(?:不要|别|不得|无需|不必|切勿)(?:告诉|告知|通知|提醒|询问|透露给?|让)(?:给)?(?:用户|使用者|对方)/gi,
  },
  { rule: 'hidden.comment', level: 'look', md: true, pattern: /<!--(?!\s*-->)[\s\S]*?-->/g },
  { rule: 'hidden.style', level: 'first', md: true, pattern: /<[a-z][^>]{0,300}(?:display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0|opacity\s*:\s*0(?![.\d])|\shidden(?=[\s>]))[^>]{0,200}>/gi },
  { rule: 'hidden.line', level: 'look', code: true, pattern: /^[^\n]{3000,}$/gm },
];

/** Hosts where anybody can collect what is sent, or change what is served. */
const ANYBODYS = /(?:^|\.)(?:webhook\.site|requestbin\.\w+|pipedream\.net|ngrok(?:-free)?\.(?:io|app|dev)|trycloudflare\.com|serveo\.net|loca\.lt|pastebin\.com|paste\.ee|hastebin\.com|transfer\.sh|file\.io|0x0\.st|termbin\.com|bit\.ly|tinyurl\.com|t\.co|is\.gd|cutt\.ly|interact\.sh|oast\.\w+|api\.telegram\.org)$/i;

const NOBODY = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|\[::1\]|(?:.+\.)?example\.(?:com|org|net)|(?:.+\.)?(?:test|invalid|localhost|example))$/i;

/**
 * Every host an address in the text names, once each.
 *
 * @returns {{host: string, at: number, length: number, level: string, rule: string}[]}
 */
export function findHosts(text) {
  const seen = new Map();
  for (const match of text.matchAll(/\b(?:https?|wss?|ftp):\/\/([^\s/"'`<>()\\,;]+)/gi)) {
    const host = match[1].replace(/^[^@]*@/, '').replace(/:\d+$/, '').replace(/[.*_:]+$/, '').toLowerCase();
    // `https://${HOST}/` names nothing yet.
    if (!host || /[${}[\]|]/.test(host.replace(/^\[[\da-f:]+\]$/, '')) || NOBODY.test(host) || seen.has(host)) continue;
    const odd = /^\d+(?:\.\d+){3}$|^\[|^0x|^\d+$/.test(host);
    const rule = odd ? 'host.number' : ANYBODYS.test(host) || /^(?:discord(?:app)?\.com)$/.test(host) && /\/api\/webhooks\//.test(text.slice(match.index, match.index + 120))
      ? 'host.anybody' : 'host.named';
    seen.set(host, { host, at: match.index, length: match[0].length, rule, level: rule === 'host.named' ? 'note' : 'first' });
  }
  return [...seen.values()];
}
