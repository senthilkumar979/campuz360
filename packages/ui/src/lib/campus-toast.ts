'use client';

import { gooeyToast } from 'goey-toast';
import {
  isCampusActionResult,
  type CampusActionOk,
  type CampusActionResult,
  type CampusFormAction,
  type CampusToastTone,
} from './campus-action';

export interface CampusToastCopy {
  title: string;
  description?: string;
  tone?: CampusToastTone;
}

export function fireCampusToast(copy: CampusToastCopy) {
  const options = copy.description ? { description: copy.description } : undefined;
  if (copy.tone === 'error') return gooeyToast.error(copy.title, options);
  if (copy.tone === 'warning') return gooeyToast.warning(copy.title, options);
  if (copy.tone === 'info') return gooeyToast.info(copy.title, options);
  if (copy.tone === 'default') return gooeyToast(copy.title, options);
  return gooeyToast.success(copy.title, options);
}

export function fireCampusSuccess(result: CampusActionOk, fallback?: CampusToastCopy) {
  if (result.share) {
    const href = result.share.href;
    gooeyToast.share({
      from: result.share.from,
      note: result.share.note,
      file: { name: result.share.name, kind: 'Notice' },
      onOpen: () => {
        if (href) window.location.assign(href);
      },
    });
    return;
  }

  if (result.message) {
    gooeyToast.message({
      from: result.message.from,
      text: result.message.text,
    });
    return;
  }

  fireCampusToast({
    title: result.title || fallback?.title || 'Saved',
    description: result.description ?? fallback?.description,
    tone: result.tone ?? fallback?.tone ?? 'success',
  });
}

export function resolveCampusResult(
  value: CampusActionResult | void,
  success: CampusToastCopy,
  error: CampusToastCopy,
): CampusActionResult {
  if (isCampusActionResult(value)) return value;
  return {
    ok: true,
    title: success.title,
    description: success.description,
    tone: success.tone && success.tone !== 'error' ? success.tone : 'success',
  };
}

export async function submitCampusConfirm(
  event: { preventDefault: () => void; currentTarget: HTMLFormElement },
  action: CampusFormAction,
  success: CampusToastCopy,
  error: CampusToastCopy,
) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  await runCampusAction(() => action(formData), success, error);
}

function isNextNavigationError(error: unknown) {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'digest' in error &&
      typeof (error as { digest?: unknown }).digest === 'string' &&
      ((error as { digest: string }).digest.startsWith('NEXT_REDIRECT') ||
        (error as { digest: string }).digest.startsWith('NEXT_NOT_FOUND')),
  );
}

export async function runCampusAction(
  action: () => Promise<CampusActionResult | void> | CampusActionResult | void,
  success: CampusToastCopy,
  error: CampusToastCopy,
) {
  try {
    const value = await action();
    const result = resolveCampusResult(value, success, error);
    if (!result.ok) {
      fireCampusToast({
        title: result.title || error.title,
        description: result.description ?? error.description,
        tone: 'error',
      });
      return result;
    }
    fireCampusSuccess(result, success);
    return result;
  } catch (err) {
    if (isNextNavigationError(err)) throw err;
    fireCampusToast({ ...error, tone: 'error' });
    return { ok: false, title: error.title, description: error.description } satisfies CampusActionResult;
  }
}
