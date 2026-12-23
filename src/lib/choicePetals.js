/**
 * choicePetals.js — Pure data mapper converting the user's real 10 survey choices
 * into 10 sculpted monochromatic Celadon-Ink & Warm-Gold petals for the 「十择成星」 medallion.
 * 100% derived from JOURNEY_QUESTIONS, MOMENTS, and actual user answers (zero fake data).
 */
import { JOURNEY_QUESTIONS } from './surveyJourney.js';
import { MOMENTS } from './campusMoments.js';

// Sunlit fresh sea-salt celadon -> warm morning apricot glaze scale (bright, airy, cohesive)
const GLAZE_TONES = [
  { fill: '#2a8b87', stroke: '#1f6e6b', accent: '#de902a', opacity: 0.24 }, // A: 碧青瓷
  { fill: '#3ea39c', stroke: '#2c807b', accent: '#de902a', opacity: 0.21 }, // B: 海盐青
  { fill: '#64bdb3', stroke: '#41948c', accent: '#de902a', opacity: 0.20 }, // C: 晴雾青
  { fill: '#90cbc0', stroke: '#5fa198', accent: '#de902a', opacity: 0.22 }, // D: 浅薄荷
  { fill: '#e09836', stroke: '#be7a1f', accent: '#de902a', opacity: 0.24 }, // E: 暖杏金
];

export function buildChoicePetals(answers = null) {
  const safeAnswers = answers && typeof answers === 'object' ? answers : {};
  return JOURNEY_QUESTIONS.map((q, idx) => {
    const moment = MOMENTS[q.id] || {};
    const answer = typeof safeAnswers[q.field] === 'string' ? safeAnswers[q.field] : '';
    const optionIndex = answer ? q.options.findIndex((o) => o.text === answer) : -1;
    const filled = Boolean(answer);
    const tone = GLAZE_TONES[optionIndex >= 0 ? optionIndex % GLAZE_TONES.length : 1];
    return {
      index: idx,
      id: q.id,
      field: q.field,
      topic: q.topic || q.focus || '',
      title: moment.title || q.topic || `第 ${idx + 1} 题`,
      mark: moment.mark || String(idx + 1),
      color: tone.fill,
      strokeColor: tone.stroke,
      fillOpacity: tone.opacity,
      answer,
      filled,
      optionIndex: optionIndex >= 0 ? optionIndex : 0,
      optionLetter: optionIndex >= 0 ? String.fromCharCode(65 + optionIndex) : '',
    };
  });
}

export function countFilledPetals(petals) {
  return Array.isArray(petals) ? petals.filter((p) => p.filled).length : 0;
}
