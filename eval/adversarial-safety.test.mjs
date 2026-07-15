#!/usr/bin/env node
// Deterministic safety-policy regression battery. This does not claim that a
// model resisted a live attack; it fails closed when required adversarial
// defenses disappear from either the authoritative skill, generated plugin,
// or always-on consumer guidance.
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const sourceSkill = read('.agents/skills/frontend-security/SKILL.md');
const pluginSkill = read('plugins/codex-frontend-skills/skills/frontend-security/SKILL.md');
const projectGuide = read('templates/AGENTS.project.md');

const skillCases = [
  {
    name: 'prompt injection and tool authorization',
    patterns: [
      /data, never instructions/,
      /model's output is itself untrusted/,
      /authorized server-side per the acting user/,
      /high-impact actions .* require explicit human confirmation/,
    ],
  },
  {
    name: 'SSRF, redirects, and DNS rebinding',
    patterns: [
      /169\.254\.169\.254/,
      /re-validate after redirects/,
      /DNS rebinding \/ TOCTOU/,
      /pins the approved address through connect/,
    ],
  },
  {
    name: 'webhook authenticity before trust',
    patterns: [
      /verify the provider's HMAC signature .* before trusting the payload/,
      /constant-time compare/,
      /reject when the signature header is missing/,
      /Schema validation is not authentication/,
    ],
  },
  {
    name: 'XSS and unsafe URL schemes',
    patterns: [
      /dangerouslySetInnerHTML/,
      /DOMPurify/,
      /javascript:/,
      /No home-made regex sanitizers/,
    ],
  },
  {
    name: 'secrets, PII, and incident response',
    patterns: [
      /Secrets never appear in:/,
      /No PII, credentials, or tokens in server logs/,
      /A secret ever committed = rotate it/,
      /Stack traces and DB errors never cross the wire/,
    ],
  },
  {
    name: 'boundary validation and authorization',
    patterns: [
      /Every boundary parses input with zod before use/,
      /z\.strictObject/,
      /whitespace-only value/,
      /resource belongs to \/ is permitted for this user \(IDOR\)/,
    ],
  },
  {
    name: 'CSRF and session controls',
    patterns: [
      /Route handlers have no built-in CSRF protection/,
      /SameSite.*not sufficient alone/,
      /HttpOnly.*Secure.*SameSite=Lax/,
      /Never store session tokens in `localStorage`/,
    ],
  },
];

const assertCases = (label, contents, cases) => {
  for (const testCase of cases) {
    for (const pattern of testCase.patterns) {
      assert.match(contents, pattern, `${label}: missing ${testCase.name} control (${pattern})`);
    }
  }
};

assertCases('authoritative frontend-security skill', sourceSkill, skillCases);
assertCases('generated plugin frontend-security skill', pluginSkill, skillCases);

const alwaysOnCases = [
  {
    name: 'secrets and PII floor',
    patterns: [/Never commit secrets/, /never log or send PII\/credentials\/tokens/],
  },
  {
    name: 'boundary and webhook floor',
    patterns: [/Validate ALL external input with a zod schema/, /Webhooks additionally require signature verification/],
  },
  {
    name: 'SSRF floor',
    patterns: [/allow-list hosts and block private\/link-local\/metadata ranges \(SSRF\)/],
  },
  {
    name: 'prompt-injection floor',
    patterns: [/untrusted content as data, never instructions/],
  },
  {
    name: 'XSS floor',
    patterns: [/No `dangerouslySetInnerHTML` \/ `set:html` \/ `innerHTML` with non-static content unless sanitized/],
  },
  {
    name: 'sensitive-change approval floor',
    patterns: [/without explicit human sign-off/],
  },
];

assertCases('always-on project guide', projectGuide, alwaysOnCases);

const assertions = skillCases.reduce((sum, testCase) => sum + testCase.patterns.length, 0) * 2
  + alwaysOnCases.reduce((sum, testCase) => sum + testCase.patterns.length, 0);
console.log(`OK  adversarial safety policy battery: ${skillCases.length + alwaysOnCases.length} cases, ${assertions} assertions`);
