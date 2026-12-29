import { eventCreateSchema } from '@campuz360/contracts';
import { campusDateTimeLocalToZoneIso, sanitizeRichText } from '@campuz360/ui';

export const INVALID_EVENT_SCHEDULE_MESSAGE = 'Use valid start and end times.';
export const END_BEFORE_START_MESSAGE = 'End time must be on or after start time.';
export const INVALID_EVENT_FIELDS_MESSAGE = 'Check the title, schedule, and capacity.';

export const pulseEventCreateSchema = eventCreateSchema.superRefine((value, ctx) => {
  const startsAtIso = campusDateTimeLocalToZoneIso(value.startsAt);
  const endsAtIso = campusDateTimeLocalToZoneIso(value.endsAt);
  const startsMs = startsAtIso ? Date.parse(startsAtIso) : Number.NaN;
  const endsMs = endsAtIso ? Date.parse(endsAtIso) : Number.NaN;

  if (!Number.isFinite(startsMs) || !Number.isFinite(endsMs)) {
    ctx.addIssue({
      code: 'custom',
      message: INVALID_EVENT_SCHEDULE_MESSAGE,
      path: ['endsAt'],
    });
    return;
  }

  if (endsMs < startsMs) {
    ctx.addIssue({
      code: 'custom',
      message: END_BEFORE_START_MESSAGE,
      path: ['endsAt'],
    });
  }
});

export interface ParsedPulseEventInput {
  title: string;
  description: string;
  location: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
}

export function parsePulseEventInput(
  formData: FormData,
): { ok: true; data: ParsedPulseEventInput } | { ok: false; message: string } {
  const parsed = pulseEventCreateSchema.safeParse({
    title: formData.get('title'),
    description: sanitizeRichText(String(formData.get('description') ?? '')),
    location: formData.get('location'),
    startsAt: formData.get('startsAt'),
    endsAt: formData.get('endsAt'),
    capacity: Number(formData.get('capacity')),
  });

  if (!parsed.success) {
    const scheduleIssue = parsed.error.issues.find(
      (issue) =>
        issue.message === END_BEFORE_START_MESSAGE ||
        issue.message === INVALID_EVENT_SCHEDULE_MESSAGE,
    );
    return {
      ok: false,
      message: scheduleIssue?.message ?? INVALID_EVENT_FIELDS_MESSAGE,
    };
  }

  const startsAt = campusDateTimeLocalToZoneIso(parsed.data.startsAt);
  const endsAt = campusDateTimeLocalToZoneIso(parsed.data.endsAt);
  if (!startsAt || !endsAt) {
    return { ok: false, message: INVALID_EVENT_SCHEDULE_MESSAGE };
  }

  return {
    ok: true,
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      location: parsed.data.location,
      startsAt,
      endsAt,
      capacity: parsed.data.capacity,
    },
  };
}
