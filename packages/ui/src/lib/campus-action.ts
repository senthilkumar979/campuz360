export type CampusToastTone = 'success' | 'error' | 'warning' | 'info' | 'default';

export interface CampusShareToast {
  from: string;
  note?: string;
  name: string;
  href?: string;
}

export interface CampusMessageToast {
  from: string;
  text: string;
}

export interface CampusActionOk {
  ok: true;
  title: string;
  description?: string;
  tone?: Exclude<CampusToastTone, 'error'>;
  share?: CampusShareToast;
  message?: CampusMessageToast;
  undoIds?: string[];
}

export interface CampusActionFail {
  ok: false;
  title: string;
  description?: string;
}

export type CampusActionResult = CampusActionOk | CampusActionFail;

export type CampusFormAction = (
  formData: FormData,
) => Promise<CampusActionResult | void> | CampusActionResult | void;

export function campusOk(
  title: string,
  extras: Omit<CampusActionOk, 'ok' | 'title'> = {},
): CampusActionOk {
  return { ok: true, title, ...extras };
}

export function campusFail(title: string, description?: string): CampusActionFail {
  return { ok: false, title, description };
}

export function isCampusActionResult(value: unknown): value is CampusActionResult {
  return Boolean(value && typeof value === 'object' && 'ok' in value);
}

export const CAMPUS_ACTION_FAILED = campusFail(
  'Something went wrong',
  'Please try again in a moment.',
);
