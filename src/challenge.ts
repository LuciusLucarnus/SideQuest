import { pick, type Strings } from './i18n';
import { questName } from './match';
import type { Lang, Localized, ProofKey, Quest, TrackingKey } from './types';

// Challenge App import format. One payload feeds the link, the JSON copy and the text template.
export type ChallengeTracking = 'counter' | 'points' | 'best' | 'checklist';
export type ChallengeProof = 'none' | 'optional' | 'required';

export type ChallengeImport = {
  source: 'sidequest';
  version: 1;
  questId: string;
  title: string;
  durationDays: number;
  tracking: ChallengeTracking;
  goal?: string;
  unit?: string;
  tasks: string[];
  proof: ChallengeProof;
  language: Lang;
};

export type ChallengeDraft = {
  questId: string;
  title: string;
  durationDays: number;
  tracking: ChallengeTracking;
  goal?: string;
  unit?: string;
  tasks: string[];
  proof: ChallengeProof;
  language: Lang;
};

export type ChallengeProblem = 'no-quest' | 'title' | 'duration' | 'tracking' | 'proof' | 'language' | 'goal' | 'unit' | 'tasks';

export type ChallengePayloadResult = { ok: true; payload: ChallengeImport } | { ok: false; reason: ChallengeProblem };

export type ChallengeSendResult =
  | { ok: true; payload: ChallengeImport; json: string; data: string; appLink: string; webLink: string }
  | { ok: false; reason: ChallengeProblem };

// Base URL of the Challenge App web import page. Defaults to the Challenge App preview.
// EXPO_PUBLIC_CHALLENGE_WEB_BASE overrides it at build time; pass a base to the helpers for tests.
export const DEFAULT_CHALLENGE_WEB_BASE = 'https://pv-43cdf177b28e-agent37-97759e02-919b-49d9-a9d5-421f2cecf7ff.freebuff.site';
const configuredWebBase = (process.env.EXPO_PUBLIC_CHALLENGE_WEB_BASE ?? '').trim().replace(/\/+$/, '');
export const CHALLENGE_WEB_BASE = configuredWebBase || DEFAULT_CHALLENGE_WEB_BASE;
// An explicit .invalid override marks the web base as unusable, so the web open falls back to the dialog.
export const CHALLENGE_WEB_BASE_READY = !CHALLENGE_WEB_BASE.includes('.invalid');

export const CHALLENGE_TRACKING_TYPES: ChallengeTracking[] = ['counter', 'points', 'best', 'checklist'];
export const CHALLENGE_PROOF_TYPES: ChallengeProof[] = ['none', 'optional', 'required'];

// SideQuest trackers use numbers for distance and days, and lists for stages and places.
export const TRACKING_TO_CHALLENGE: Record<TrackingKey, ChallengeTracking> = {
  distance: 'counter',
  days: 'counter',
  stages: 'checklist',
  places: 'checklist',
};

export const PROOF_TO_CHALLENGE: Record<ProofKey, ChallengeProof> = {
  track: 'required',
  photo: 'required',
  checkin: 'optional',
};

// Units only exist for the counter trackers. Checklist trackers send neither goal nor unit.
export const TRACKING_UNITS: Partial<Record<TrackingKey, Localized>> = {
  distance: { de: 'km', en: 'km' },
  days: { de: 'Tage', en: 'days' },
};

export function needsGoal(tracking: ChallengeTracking): boolean {
  return tracking === 'counter' || tracking === 'best';
}

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

export function makeChallengeImport(draft: ChallengeDraft): ChallengePayloadResult {
  const questId = clean(draft.questId);
  if (!questId) return { ok: false, reason: 'no-quest' };
  const title = clean(draft.title);
  if (!title) return { ok: false, reason: 'title' };
  if (!Number.isInteger(draft.durationDays) || draft.durationDays < 1) return { ok: false, reason: 'duration' };
  if (!CHALLENGE_TRACKING_TYPES.includes(draft.tracking)) return { ok: false, reason: 'tracking' };
  if (!CHALLENGE_PROOF_TYPES.includes(draft.proof)) return { ok: false, reason: 'proof' };
  if (draft.language !== 'de' && draft.language !== 'en') return { ok: false, reason: 'language' };
  const tasks = draft.tasks.map(clean).filter((task) => task.length > 0);
  if (tasks.length === 0) return { ok: false, reason: 'tasks' };

  if (needsGoal(draft.tracking)) {
    const goal = clean(draft.goal ?? '');
    const unit = clean(draft.unit ?? '');
    if (!goal) return { ok: false, reason: 'goal' };
    if (!unit) return { ok: false, reason: 'unit' };
    return {
      ok: true,
      payload: {
        source: 'sidequest',
        version: 1,
        questId,
        title,
        durationDays: draft.durationDays,
        tracking: draft.tracking,
        goal,
        unit,
        tasks,
        proof: draft.proof,
        language: draft.language,
      },
    };
  }

  return {
    ok: true,
    payload: {
      source: 'sidequest',
      version: 1,
      questId,
      title,
      durationDays: draft.durationDays,
      tracking: draft.tracking,
      tasks,
      proof: draft.proof,
      language: draft.language,
    },
  };
}

export function challengeDraft(quest: Quest, lang: Lang): ChallengeDraft {
  const trackingKey = quest.challenge.tracking;
  const unit = TRACKING_UNITS[trackingKey];
  return {
    questId: quest.id,
    title: questName(quest, lang),
    durationDays: quest.days,
    tracking: TRACKING_TO_CHALLENGE[trackingKey],
    goal: pick(quest.challenge.goal, lang),
    unit: unit ? pick(unit, lang) : undefined,
    tasks: quest.firstSteps.map((step) => pick(step, lang)),
    proof: PROOF_TO_CHALLENGE[quest.challenge.proof],
    language: lang,
  };
}

const B64URL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8Bytes(text: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i += 1;
      } else {
        code = 0xfffd;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      code = 0xfffd;
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

// URL-safe Base64 of the UTF-8 bytes. The trailing padding is left out.
export function base64UrlEncode(text: string): string {
  const bytes = utf8Bytes(text);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64URL[b0 >> 2];
    out += B64URL[((b0 & 0x03) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += B64URL[((b1 & 0x0f) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += B64URL[b2 & 0x3f];
  }
  return out;
}

export function challengeAppLink(data: string): string {
  return `challengeapp://import?data=${data}`;
}

export function normalizeWebBase(base: string): string {
  const trimmed = base.trim().replace(/\/+$/, '');
  return trimmed || CHALLENGE_WEB_BASE;
}

export function challengeWebLink(data: string, base: string = CHALLENGE_WEB_BASE): string {
  return `${normalizeWebBase(base)}/import?data=${data}`;
}

export function buildChallengeFromDraft(draft: ChallengeDraft, webBase: string = CHALLENGE_WEB_BASE): ChallengeSendResult {
  const made = makeChallengeImport(draft);
  if (!made.ok) return made;
  const json = JSON.stringify(made.payload);
  const data = base64UrlEncode(json);
  return {
    ok: true,
    payload: made.payload,
    json,
    data,
    appLink: challengeAppLink(data),
    webLink: challengeWebLink(data, webBase),
  };
}

// Builds everything at once: the payload, the encoded data and both links. No quest, goal or task, no link.
export function buildChallengeSend(
  quest: Quest | null | undefined,
  lang: Lang,
  webBase: string = CHALLENGE_WEB_BASE,
): ChallengeSendResult {
  if (!quest) return { ok: false, reason: 'no-quest' };
  return buildChallengeFromDraft(challengeDraft(quest, lang), webBase);
}

// Human-readable form of the same payload, for pasting by hand.
export function challengeToText(payload: ChallengeImport, t: Strings): string {
  const lines = [
    `${t.appName}: ${payload.title}`,
    '',
    `${t.fieldName}: ${payload.title}`,
    `${t.fieldDuration}: ${t.challengeDays(payload.durationDays)}`,
    `${t.fieldTracking}: ${t.challengeTracking[payload.tracking]}`,
  ];
  if (payload.goal !== undefined) lines.push(`${t.fieldGoal}: ${payload.goal}`);
  if (payload.unit !== undefined) lines.push(`${t.fieldUnit}: ${payload.unit}`);
  lines.push(`${t.fieldTasks}:`);
  payload.tasks.forEach((task, index) => lines.push(`${index + 1}. ${task}`));
  lines.push(`${t.fieldProof}: ${t.challengeProof[payload.proof]}`);
  return lines.join('\n');
}
