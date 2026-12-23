import {cleanStoryReflection} from './campusStory.js';
import {buildDaySurveyBridge,cleanDaySurveyContext} from './daySurveyBridge.js';
import { MATRIX_VERSION, isKnownOption } from './surveySchema.js';
import { JOURNEY_QUESTIONS as QUESTIONS, journeyIndex } from './surveyJourney.js';

export const SURVEY_DRAFT_KEY = 'campus-insight:survey-draft';

// Only deliberate answers count towards progress. The route itself is sufficient
// to rebuild pending recommendations, even if the user changes a decision later.
function personalAnswers(answers, confirmedFields) {
  const confirmed = Array.isArray(confirmedFields) ? new Set(confirmedFields) : null;
  return Object.fromEntries(QUESTIONS
    .filter(q => (!confirmed || confirmed.has(q.field)) && isKnownOption(q.field, answers?.[q.field]))
    .map(q => [q.field, answers[q.field]]));
}

/** Only retain valid answers in this tab; storage failures never block the quiz. */
export function readSurveyDraft(storage, scope = '') {
  try {
    const draft = JSON.parse((storage ?? globalThis.sessionStorage)?.getItem(scope ? `${SURVEY_DRAFT_KEY}:${scope}` : SURVEY_DRAFT_KEY) || 'null');
    if (!draft || draft.version !== MATRIX_VERSION || !Number.isInteger(draft.index)
      || draft.index < 0 || draft.index >= QUESTIONS.length) return null;
    const requested = draft.questionId ? journeyIndex(draft.questionId) : QUESTIONS.length - 1;
    if (requested < 0) return null;
    const storyContext = cleanStoryReflection(draft.storyContext);
    const dayContext = cleanDaySurveyContext(draft.dayContext);
    const answers = personalAnswers(draft.answers, draft.confirmedFields);
    // A legacy map draft can include automatic values without any evidence of
    // confirmation. Leave a matching value as a suggestion for review.
    if (dayContext && !Array.isArray(draft.confirmedFields)) {
      const suggestions = buildDaySurveyBridge(dayContext).suggestions;
      for (const field of Object.keys(answers)) {
        if (answers[field] === suggestions[field]) delete answers[field];
      }
    }
    const fields = Object.keys(answers);
    if (draft.index > 0 && !fields.length && !dayContext && !storyContext) return null;
    // Jumping between petals leaves gaps. Resume at the first one, retaining
    // later choices. Finished drafts can be reopened at the requested question.
    const firstMissing = QUESTIONS.findIndex(q => !answers[q.field]);
    return {
      index: firstMissing < 0 ? requested : firstMissing,
      answers,
      ...(storyContext ? { storyContext } : {}),
      ...(dayContext ? { dayContext } : {}),
      ...(dayContext || Array.isArray(draft.confirmedFields) ? { confirmedFields: fields } : {}),
    };
  } catch { return null; }
}

export function saveSurveyDraft(index, answers, storage, scope = '', storyContext, dayContext, confirmedFields) {
  try {
    const cleanAnswers = personalAnswers(answers, confirmedFields);
    const cleanStory = cleanStoryReflection(storyContext);
    const cleanDay = cleanDaySurveyContext(dayContext);
    (storage ?? globalThis.sessionStorage)?.setItem(scope ? `${SURVEY_DRAFT_KEY}:${scope}` : SURVEY_DRAFT_KEY, JSON.stringify({
      version: MATRIX_VERSION,
      index,
      questionId: QUESTIONS[index]?.id,
      answers: cleanAnswers,
      ...(cleanStory ? { storyContext: cleanStory } : {}),
      ...(cleanDay ? { dayContext: cleanDay } : {}),
      ...(cleanDay || Array.isArray(confirmedFields) ? { confirmedFields: Object.keys(cleanAnswers) } : {}),
    }));
  } catch { /* Disabled storage is a supported browser setting. */ }
}

export function clearSurveyDraft(storage, scope = '') {
  try { (storage ?? globalThis.sessionStorage)?.removeItem(scope ? `${SURVEY_DRAFT_KEY}:${scope}` : SURVEY_DRAFT_KEY); } catch { /* Best effort. */ }
}

export function clearAccountDrafts(userId, storage) {
  try {
    const target = storage ?? globalThis.sessionStorage;
    if (!userId) {
      target?.removeItem(SURVEY_DRAFT_KEY);
      return;
    }
    const exact = `${SURVEY_DRAFT_KEY}:${userId}`;
    const prefix = `${SURVEY_DRAFT_KEY}:${userId}:`;
    const keys = Array.from({ length: target.length }, (_, index) => target.key(index)).filter(key => key === exact || key?.startsWith(prefix));
    for (const key of keys) target.removeItem(key);
  } catch { /* Disabled storage is supported. */ }
}
