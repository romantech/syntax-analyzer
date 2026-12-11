import type { RequestHandler } from 'express';
import type Redis from 'ioredis';
import { z } from 'zod';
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

const sampleSchema = z
  .object({
    id: z.string().regex(/^[\w-]{21}$/),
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
