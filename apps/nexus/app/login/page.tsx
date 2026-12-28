import { redirect } from 'next/navigation';
import { parseLoginFeedback, type LoginSearchParams } from '../../lib/auth-feedback';
import { LoginScreen } from './login-screen';

function resetFeedbackHref(params: LoginSearchParams) {
  const query = new URLSearchParams();
  if (params.flow) query.set('flow', params.flow);
  if (params.error) query.set('error', params.error);
  if (params.status) query.set('status', params.status);
  if (params.fields) query.set('fields', params.fields);
  const suffix = query.toString();
  return suffix ? `/forgot-password?${suffix}` : '/forgot-password';
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const params = await searchParams;
  if (params.flow === 'reset') redirect(resetFeedbackHref(params));

  return <LoginScreen feedback={parseLoginFeedback(params)} />;
}
