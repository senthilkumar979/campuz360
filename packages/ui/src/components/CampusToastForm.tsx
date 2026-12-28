'use client';

import { useRef, type FormEvent, type ReactNode } from 'react';
import { gooeyToast } from 'goey-toast';
import type { CampusFormAction } from '../lib/campus-action';
import { hideCampusPageLoader, showCampusPageLoader } from '../lib/campus-loader-pending';
import { fireCampusSuccess, resolveCampusResult, type CampusToastCopy } from '../lib/campus-toast';

interface CampusToastFormProps {
  action: CampusFormAction;
  children: ReactNode;
  className?: string;
  loading: string;
  success: CampusToastCopy;
  error: CampusToastCopy;
  onSuccess?: () => void;
}

export const CampusToastForm = ({
  action,
  children,
  className,
  loading,
  success,
  error,
  onSuccess,
}: CampusToastFormProps) => {
  const formRef = useRef<HTMLFormElement>(null);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);

    showCampusPageLoader();
    const pending = (async () => {
      try {
        const value = await action(formData);
        const result = resolveCampusResult(value, success, error);
        if (!result.ok) {
          const fail = new Error(result.title) as Error & { description?: string };
          fail.description = result.description;
          throw fail;
        }
        return result;
      } finally {
        hideCampusPageLoader();
      }
    })();

    void gooeyToast.promise(pending, {
      loading,
      success: (result) => result.title || success.title,
      error: (err) => (err instanceof Error && err.message ? err.message : error.title),
      description: {
        loading,
        success: (result) => result.description ?? success.description,
        error: (err) =>
          err instanceof Error && 'description' in err && typeof err.description === 'string'
            ? err.description
            : error.description,
      },
      action: {
        error: {
          label: 'Retry',
          onClick: () => formRef.current?.requestSubmit(),
        },
      },
    });

    void pending
      .then((result) => {
        form.reset();
        if (result.share || result.message || (result.tone && result.tone !== 'success')) {
          gooeyToast.dismiss();
          fireCampusSuccess(result, success);
        }
        onSuccess?.();
      })
      .catch((err: unknown) => {
        if (
          err &&
          typeof err === 'object' &&
          'digest' in err &&
          typeof (err as { digest?: unknown }).digest === 'string' &&
          (err as { digest: string }).digest.startsWith('NEXT_REDIRECT')
        ) {
          throw err;
        }
      });
  };

  return (
    <form ref={formRef} className={className} onSubmit={onSubmit}>
      {children}
    </form>
  );
};
