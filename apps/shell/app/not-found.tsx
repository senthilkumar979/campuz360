import Link from 'next/link';
import { Button, Card, Logo } from '@campuz360/ui';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-4 px-4">
      <Logo />
      <Card className="w-full text-center">
        <h1 className="text-3xl font-extrabold">404 – Page not found</h1>
        <p className="mt-2 text-mut">That route does not exist in Campuz360.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/">Back to Dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/handbook">Handbook</Link>
          </Button>
        </div>
      </Card>
    </main>
  );
}
