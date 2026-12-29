'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@campuz360/ui';
import {
  leaveRequestModalOpenState,
} from '../lib/action-feedback';
import { LeaveRequestForm } from './LeaveRequestForm';

export function LeaveRequestModal({
  errorCode,
  success,
}: {
  errorCode?: string;
  success: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(
    leaveRequestModalOpenState(false, errorCode, success),
  );
  const [resetKey, setResetKey] = useState(0);

  useEffect(() => {
    setIsOpen((current) => leaveRequestModalOpenState(current, errorCode, success));
  }, [errorCode, success]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  const closeModal = () => {
    setIsOpen(false);
    setResetKey((current) => current + 1);
    const url = new URL(window.location.href);
    url.searchParams.delete('leaveError');
    url.searchParams.delete('leaveSuccess');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  };

  return (
    <>
      <Button type="button" onClick={() => setIsOpen(true)}>
        + New leave request
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="leave-request-title"
        onCancel={(event) => {
          event.preventDefault();
          closeModal();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeModal();
        }}
        className="fixed inset-0 m-auto max-h-[min(90vh,44rem)] w-[min(92vw,36rem)] overflow-hidden rounded-[28px] border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-ink/45"
      >
        <div className="border-b border-line px-6 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="leave-request-title" className="text-xl font-extrabold tracking-tight">
                Submit leave request
              </h2>
              <p className="mt-1 text-sm text-mut">Enter the dates and reason for your leave.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={closeModal}>
              Close
            </Button>
          </div>
        </div>
        <div className="overflow-y-auto px-6 py-5">
          <LeaveRequestForm
            errorCode={errorCode}
            success={success}
            resetKey={resetKey}
            onCancel={closeModal}
          />
        </div>
      </dialog>
    </>
  );
}
