/**
 * The session behind the "Try an example" button.
 *
 * Written for this page and nobody's transcript: a short afternoon with an
 * agent in which a key is pasted, a password turns up in a tool's output, and
 * an account name sits in every path. The key and the password are made up,
 * and the key is put together here from two pieces so that the scanners which
 * watch public repositories for leaked keys do not take this file for one.
 */

const FOLDER = '/Users/marta.oliveira/work/invoice-mailer';
const KEY = ['sk_live', '4eC39HqLyjWDarjtT1zdp7dcEXAMPLE'].join('_');

const at = (minute, second = 0) => `2026-12-04T14:${String(minute).padStart(2, '0')}:${String(second).padStart(2, '0')}.000Z`;

let count = 0;
function record(type, time, content, extra = {}) {
  count += 1;
  return {
    parentUuid: count === 1 ? null : `00000000-0000-4000-8000-${String(count - 1).padStart(12, '0')}`,
    isSidechain: false,
    type,
    message: { role: type, content },
    uuid: `00000000-0000-4000-8000-${String(count).padStart(12, '0')}`,
    timestamp: time,
    cwd: FOLDER,
    sessionId: '5e551011-0000-4000-8000-000000000000',
    gitBranch: 'fix-retries',
    ...extra,
  };
}

const ENV = [
  'MAIL_HOST=smtp.example.net',
  'MAIL_PASSWORD=t4ble-Lamp-92',
  'DATABASE_URL=postgres://mailer:b1ue-Kettle@db.example.net:5432/invoices',
  'RETRIES=3',
].join('\n');

export function makeExample() {
  count = 0;
  const records = [
    record('user', at(2), 'The invoice mailer sends some customers two copies. Here is the live Stripe key '
      + `if you need it: ${KEY}\n\nThe last complaint came from daniel.reyes@example.com, on +44 7700 900123.`),
    record('assistant', at(2, 9), [
      { type: 'thinking', thinking: 'Two copies suggests a retry after a success that was reported as a failure. Look at how the send is retried first.', signature: '' },
      { type: 'text', text: 'I will not need the key. Two copies usually means a send that worked and was retried anyway, so I will read the retry code first.' },
      { type: 'tool_use', id: 'toolu_01', name: 'Bash', input: { command: `grep -rn "retry" ${FOLDER}/src`, description: 'Find the retry code' } },
    ]),
    record('user', at(2, 11), [
      { type: 'tool_result', tool_use_id: 'toolu_01', content: `${FOLDER}/src/send.js:14:  retry(send, { times: 3, timeout: 2000 })` },
    ], { toolUseResult: { stdout: `${FOLDER}/src/send.js:14:  retry(send, { times: 3, timeout: 2000 })`, stderr: '' } }),
    record('assistant', at(2, 20), [
      { type: 'text', text: 'It gives up after two seconds and sends again. I will check how the mail server is configured.' },
      { type: 'tool_use', id: 'toolu_02', name: 'Read', input: { file_path: `${FOLDER}/.env` } },
    ]),
    record('user', at(2, 21), [
      { type: 'tool_result', tool_use_id: 'toolu_02', content: ENV },
    ], { toolUseResult: { type: 'text', file: { filePath: `${FOLDER}/.env`, content: ENV } } }),
    record('assistant', at(3, 2), [
      { type: 'text', text: 'Found it. The server takes about three seconds to answer, and the code waits two:\n\n```js\nretry(send, { times: 3, timeout: 2000 })\n```\n\nThe first message has already gone when the second is sent. I would wait ten seconds, and give each invoice an id the server can recognise a repeat by.' },
    ]),
    record('user', at(4), 'Do both. And write a note to Daniel to say sorry.'),
    record('assistant', at(4, 15), [
      { type: 'text', text: 'Both are in `src/send.js`. For the note:\n\nDear Daniel Reyes,\n\nYou were sent the same invoice twice. Only one is owed, and the fault that caused it has been fixed.' },
    ]),
  ];
  const text = `${records.map((item) => JSON.stringify(item)).join('\n')}\n`;
  return new File([text], 'example-session.jsonl', { type: 'application/x-ndjson' });
}
