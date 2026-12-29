/**
 * A tool page's work, offered to an agent in the browser through WebMCP.
 *
 * GENERATED INTO EACH TOOL. This file lives at shared/js/agent-tools.js and the
 * build copies it to <tool>/src/shared/agent-tools.js. Edit the shared copy.
 *
 * WHY THIS IS ONE FILE
 *
 * The API is a draft in an origin trial, and has had three names in a year. A
 * browser that has none of them is the normal case. So everything that knows a
 * name is here, and a tool page only says what it can do.
 *
 * WHAT AN AGENT IS GIVEN
 *
 * An agent may well run on somebody else's computer, so whatever a tool returns
 * has left this device. The rule that keeps this site's promise is that `run`
 * is given the agent's own input and nothing else: it must not read the boxes,
 * the files or the results on the page, and must not change them either. What
 * comes back is then made only of what the agent sent. A page that wants to
 * offer more has to ask the person first, and has to say so on the page.
 */

import { phrase } from './phrases.js';

/** Longer text belongs in the page itself, where it can be a file. */
export const MOST_TEXT = 500000;

/**
 * Whether an input is what the schema says. The browser is not required to have
 * checked, and an agent's mistake should come back as an answer it can use.
 *
 * Reads only the parts of JSON Schema the tools here use.
 *
 * @returns {string|null} the name of the first argument that is wrong
 */
export function wrongArgument(input, schema) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return 'input';
  const missing = (schema.required ?? []).find((name) => !Object.hasOwn(input, name));
  if (missing) return missing;
  for (const [name, value] of Object.entries(input)) {
    const rule = Object.hasOwn(schema.properties, name) ? schema.properties[name] : null;
    if (!rule) return name;
    if (rule.type === 'integer' ? !Number.isInteger(value) : typeof value !== rule.type) return name;
    if (rule.enum && !rule.enum.includes(value)) return name;
    if (rule.minLength !== undefined && value.length < rule.minLength) return name;
    if (rule.maxLength !== undefined && value.length > rule.maxLength) return name;
    if (rule.minimum !== undefined && value < rule.minimum) return name;
    if (rule.maximum !== undefined && value > rule.maximum) return name;
  }
  return null;
}

/**
 * Offer one thing this page can do.
 *
 * The title and the description come from the phrases `agent.title` and
 * `agent.description`, since a browser may show both to the person.
 *
 * @param {object} tool
 * @param {string} tool.name
 * @param {Record<string, object>} tool.properties  JSON Schema of each argument
 * @param {string[]} tool.required
 * @param {(input: object) => object|Promise<object>} tool.run  the agent's input
 *   to a plain object. An error is given back as `{ok: false, message}`.
 * @param {(error: unknown) => string} [tool.explain]  an error as a sentence
 * @param {object} [scope]  the window, for the tests
 * @returns {boolean} whether a browser was there to take it
 */
export function offerToAgents({ name, properties, required, run, explain }, scope = globalThis) {
  const inputSchema = { type: 'object', properties, required, additionalProperties: false };
  const title = phrase('agent.title');
  const description = phrase('agent.description');

  const execute = async (input) => {
    const wrong = wrongArgument(input, inputSchema);
    if (wrong) return { ok: false, code: 'invalid_arguments', argument: wrong };
    try {
      return { ok: true, ...await run(input) };
    } catch (error) {
      return { ok: false, code: 'failed', message: explain ? explain(error) : String(error?.message ?? error) };
    }
  };

  // The newest draft, then the origin trial, then the name before that. The
  // result repeats the agent's own text, which can be a page from anywhere, so
  // it is never marked as something to trust.
  const shapes = [
    [scope.toolManager, {
      name,
      naturalLanguageProperties: {
        title, description, inputSchema,
        annotations: { effectHint: 'none', outputTrustHint: 'untrusted' },
      },
      execute,
    }],
    ...[scope.document?.modelContext, scope.navigator?.modelContext].map((context) => [context, {
      name, title, description, inputSchema, execute,
      annotations: { readOnlyHint: true, consequentialHint: false, untrustedContentHint: true },
    }]),
  ];
  for (const [context, tool] of shapes) {
    if (typeof context?.registerTool !== 'function') continue;
    // A browser that refuses costs the visitor nothing: the page is the tool.
    try {
      Promise.resolve(context.registerTool(tool)).catch(() => {});
      return true;
    } catch {
      // Try the next name for it.
    }
  }
  return false;
}
