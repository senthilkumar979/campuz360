'use server';

import { decideLeave } from '../lib/flow-actions/decide-leave';
import { submitLeave } from '../lib/flow-actions/submit-leave';

export async function submitLeaveAction(formData: FormData): Promise<void> {
  await submitLeave(formData);
}

export async function decideLeaveAction(formData: FormData): Promise<void> {
  await decideLeave(formData);
}
