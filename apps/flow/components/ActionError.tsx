export function ActionError({ message }: { message: string | null }) {
  if (!message) return null;

  return (
    <p role="alert" className="rounded-xl border border-danger/30 bg-card px-3 py-2 text-xs font-medium text-danger">
      {message}
    </p>
  );
}
