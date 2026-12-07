import { expect, it } from 'vitest';
import { MODEL_LESSONS } from '../registries/academy/modelLessons';
import { ALL_MODELS } from '../shared/types/models';

it('provides two distinct worked cases and a takeaway for every catalog model', () => {
  expect(Object.keys(MODEL_LESSONS).sort()).toEqual(ALL_MODELS.map(({ id }) => id).sort());

  for (const [id, lesson] of Object.entries(MODEL_LESSONS)) {
    const [[firstLabel, firstDetail], [secondLabel, secondDetail]] = lesson.cases;
    expect(lesson.question, id).toMatch(/\?$/);
    expect(firstLabel, id).not.toBe(secondLabel);
    expect(firstDetail, id).not.toBe(secondDetail);
    for (const text of [firstLabel, firstDetail, secondLabel, secondDetail, lesson.takeaway]) {
      expect(text.trim(), id).not.toBe('');
    }
  }
});
