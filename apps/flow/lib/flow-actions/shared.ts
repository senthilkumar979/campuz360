import { revalidatePath } from 'next/cache';

export function revalidateFlowPaths() {
  revalidatePath('/flow');
  revalidatePath('/flow/tasks');
}
