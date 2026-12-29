import type { RequestHandler } from 'express';
import type Redis from 'ioredis';
import { z } from 'zod';
import {
  explanationLanguages,
  parseExplanation,
} from '@/services/openAI/explanation';
import { CustomError } from '@/utils';

const EDITOR_SAMPLES_KEY = 'editor:samples';

const constituentSchema = z.object({
  id: z.int().positive(),
  elementId: z.int().positive(),
  label: z.string().min(1),
  abbreviation: z.string().min(1),
  type: z.enum(['clause', 'phrase', 'token', 'token-group']),
  comment: z.string().optional(),
});

const segmentSchema = z.object({
  id: z.int().positive(),
  begin: z.int().nonnegative(),
  end: z.int().positive(),
  constituents: z.array(constituentSchema),
  get children(): z.ZodArray<typeof segmentSchema> {
    return z.array(segmentSchema);
  },
});

const hasValidRanges = ({
  begin,
  end,
  children,
}: z.infer<typeof segmentSchema>): boolean => {
  if (begin >= end) return false;

  let previousEnd = begin;
  for (const child of children.toSorted(
    (left, right) => left.begin - right.begin,
  )) {
    if (child.begin < previousEnd || child.end > end || !hasValidRanges(child))
      return false;

    previousEnd = child.end;
  }
  return true;
};

const sampleId = z.string().regex(/^[\w-]{21}$/);
const sampleSchema = z
  .object({
    id: sampleId,
    order: z.int().nonnegative(),
    source: z.literal('sample'),
    createdAt: z.iso.datetime(),
    sentence: z.array(z.string().min(1)).min(1),
    rootSegment: segmentSchema,
    isAnalyzedByGPT: z.boolean(),
  })
  .refine(
    ({ rootSegment, sentence }) =>
      rootSegment.begin === 0 &&
      rootSegment.end === sentence.length &&
      hasValidRanges(rootSegment),
  );

const samplesSchema = z.array(
  z
    .tuple([z.string(), sampleSchema])
    .refine(([id, sample]) => id === sample.id),
);

export const createEditorSamplesHandler =
  (redis: Pick<Redis, 'hgetall'>): RequestHandler =>
  async (_req, res) => {
    res.set('Cache-Control', 'no-store');

    let payload: unknown;
    try {
      const fields = await redis.hgetall(EDITOR_SAMPLES_KEY);
      payload = Object.entries(fields).map(([id, value]) => [
        id,
        JSON.parse(value),
      ]);
    } catch {
      throw new CustomError(503, 'Editor samples are unavailable.');
    }

    const samples = samplesSchema.safeParse(payload);
    if (!samples.success)
      throw new CustomError(503, 'Editor samples are unavailable.');

    const ordered = samples.data
      .map(([, sample]) => sample)
      .sort(
        (left, right) =>
          left.order - right.order || left.id.localeCompare(right.id, 'en'),
      )
      .map(({ order: _order, ...sample }) => sample);
    res.json(ordered);
  };

const explanationQuery = z.object({
  id: sampleId,
  language: z.enum(explanationLanguages),
});

const explanationRecord = explanationQuery.extend({
  sentence: sampleSchema.shape.sentence,
  explanation: z.unknown(),
});

export const createSampleExplanationHandler =
  (redis: Pick<Redis, 'hget'>): RequestHandler =>
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const query = explanationQuery.safeParse(req.query);
    if (!query.success)
      throw new CustomError(400, 'Invalid sample explanation request.');

    const { id, language } = query.data;
    const unavailable = new CustomError(
      503,
      'Sample explanation is unavailable.',
    );
    let sample: z.infer<typeof sampleSchema> | null;
    let record: z.infer<typeof explanationRecord> | null;
    try {
      const [source, value] = await Promise.all([
        redis.hget(EDITOR_SAMPLES_KEY, id),
        redis.hget('editor:sample-explanations', `${id}:${language}`),
      ]);
      sample = source === null ? null : sampleSchema.parse(JSON.parse(source));
      record =
        value === null ? null : explanationRecord.parse(JSON.parse(value));
    } catch {
      throw unavailable;
    }
    if (
      !sample ||
      sample.id !== id ||
      record?.id !== id ||
      record.language !== language ||
      JSON.stringify(record.sentence) !== JSON.stringify(sample.sentence)
    )
      throw new CustomError(404, 'Sample explanation not found.');

    const explanation = parseExplanation(record.explanation, sample.sentence);
    if (!explanation) throw unavailable;
    res.json({ id, language, sentence: sample.sentence, explanation });
  };
