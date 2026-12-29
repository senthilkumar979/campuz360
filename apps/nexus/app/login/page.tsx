import { shellUrl } from '@campuz360/auth';
import { Badge, CampusFlashToasts, Logo } from '@campuz360/ui';
import { parseLoginFeedback, type LoginSearchParams } from '../../lib/auth-feedback';
import { LoginForms } from './login-forms';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<LoginSearchParams>;
}) {
  const feedback = parseLoginFeedback(await searchParams);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-12">
      <CampusFlashToasts
        message={feedback?.status === 'reset_sent' ? feedback.message : null}
        tone="info"
        clearHref="/nexus/login?flow=reset"
      />
      <div className="flex items-center gap-3">
        <Logo />
        <div>
          <Badge>Nexus</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight">Sign in</h1>
        </div>
      </div>
      <LoginForms feedback={feedback} />
      <p className="text-center text-sm text-mut">
        {/* Plain <a> to Shell origin — Next Link would stay under /nexus basePath */}
        <a href={shellUrl('/')} className="text-blue">
          Back to Shell
        </a>
      </p>
    </main>
  );
}
