'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getUser, getUserPermissions } from '@campuz360/auth/server';
import { campusFail, campusNowIso, campusOk, richTextToPlain } from '@campuz360/ui';
import { resolveAudienceRecipientIds } from '../lib/announcement-recipients';
import {
  canPublishAnnouncement,
  mapConnectWriteError,
  validateAnnouncementInput,
} from '../lib/announcements';

export async function publishAnnouncementAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required', 'Sign in to publish a campus notice.');

  const permissions = await getUserPermissions(user.id);
  if (!canPublishAnnouncement(permissions)) {
    return campusFail('Permission denied', 'You do not have permission to publish announcements.');
  }

  const validated = validateAnnouncementInput(formData);
  if (!validated.ok) return validated.error;

  const supabase = await createClient();
  const { error } = await supabase.from('connect_announcements').insert({
    author_id: user.id,
    ...validated.data,
  });
  if (error) return mapConnectWriteError(error, 'publish');

  const recipientIds = await resolveAudienceRecipientIds(supabase, validated.data.audience, user.id);
  for (const recipientId of recipientIds) {
    await supabase.rpc('create_notification', {
      p_user_id: recipientId,
      p_title: validated.data.title,
      p_message: richTextToPlain(validated.data.content).slice(0, 180),
      p_link: '/connect',
      p_category: 'announcements',
    });
  }
  revalidatePath('/connect');
  return campusOk('Announcement published', {
    description: validated.data.title,
    share: {
      from: 'Connect',
      note: 'The notice is on the campus feed.',
      name: validated.data.title,
      href: '/connect',
    },
  });
}

export async function markReadAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const id = String(formData.get('id'));
  const supabase = await createClient();
  const { error } = await supabase.from('connect_notifications').update({ is_read: true }).eq('id', id).eq('user_id', user.id);
  if (error) return campusFail('Could not mark as read');
  revalidatePath('/connect/notifications');
  return campusOk('Marked as read', {
    tone: 'info',
    message: { from: 'Connect', text: 'This notice is marked read.' },
    undoIds: [id],
  });
}

export async function markUnreadAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const ids = String(formData.get('ids') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  if (!ids.length) return campusFail('Nothing to undo');
  const supabase = await createClient();
  const { error } = await supabase.from('connect_notifications').update({ is_read: false }).in('id', ids).eq('user_id', user.id);
  if (error) return campusFail('Could not restore unread');
  revalidatePath('/connect/notifications');
  return campusOk('Marked unread again', { tone: 'info' });
}

export async function deleteNotificationAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const id = String(formData.get('id'));
  const supabase = await createClient();
  const { error } = await supabase.from('connect_notifications').delete().eq('id', id).eq('user_id', user.id);
  if (error) return campusFail('Could not delete notification');
  revalidatePath('/connect/notifications');
  return campusOk('Notification deleted', { description: 'It is no longer in your inbox.' });
}

export async function markAllReadAction(_formData?: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const { data: unread } = await supabase
    .from('connect_notifications')
    .select('id')
    .eq('user_id', user.id)
    .eq('is_read', false);
  const undoIds = (unread ?? []).map((row) => row.id);
  const { error } = await supabase.from('connect_notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
  if (error) return campusFail('Could not mark all as read');
  revalidatePath('/connect/notifications');
  return campusOk('Inbox marked read', {
    description: undoIds.length ? `${undoIds.length} notices updated.` : 'You were already caught up.',
    undoIds,
  });
}

export async function savePrefsAction(formData: FormData) {
  const user = await getUser();
  if (!user) return campusFail('Sign in required');
  const supabase = await createClient();
  const payload = {
    user_id: user.id,
    email_workflow: formData.get('email_workflow') === 'on',
    email_announcements: formData.get('email_announcements') === 'on',
    email_events: formData.get('email_events') === 'on',
    inapp_workflow: formData.get('inapp_workflow') === 'on',
    inapp_announcements: formData.get('inapp_announcements') === 'on',
    inapp_events: formData.get('inapp_events') === 'on',
    updated_at: campusNowIso(),
  };
  const { error } = await supabase.from('connect_preferences').upsert(payload);
  if (error) return mapConnectWriteError(error, 'prefs');
  revalidatePath('/connect/settings');
  return campusOk('Preferences saved', { description: 'Your campus notification channels are updated.' });
}
