import {
  FIELD_ERROR_MESSAGES,
  type AuthFeedback,
  type AuthField,
  type AuthFlow,
} from '../../lib/auth-feedback';

export function AuthAlert({
  feedback,
  flow,
  id,
}: {
  feedback: AuthFeedback | null;
  flow: AuthFlow;
  id?: string;
}) {
  if (!feedback || feedback.flow !== flow) return null;
  const isStatus = Boolean(feedback.status);
  return (
    <p
      id={id}
      role={isStatus ? 'status' : 'alert'}
      className={
        isStatus
          ? 'mb-4 rounded-2xl border border-success/30 bg-[#e3f7ec] px-3 py-2 text-xs font-medium text-success'
          : 'mb-4 rounded-2xl border border-danger/30 bg-[#fde8ee] px-3 py-2 text-xs font-medium text-danger'
      }
    >
      {feedback.message}
    </p>
  );
}

export function FieldError({
  feedback,
  flow,
  field,
  id,
}: {
  feedback: AuthFeedback | null;
  flow: AuthFlow;
  field: AuthField;
  id: string;
}) {
  if (!feedback || feedback.flow !== flow || !feedback.fields.includes(field)) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-danger">
      {FIELD_ERROR_MESSAGES[field]}
    </p>
  );
}

export function fieldA11y(
  feedback: AuthFeedback | null,
  flow: AuthFlow,
  field: AuthField,
): { 'aria-invalid'?: true; 'aria-describedby'?: string } {
  const hasError = Boolean(feedback?.flow === flow && feedback.fields.includes(field));
  if (!hasError) return {};
  return {
    'aria-invalid': true,
    'aria-describedby': `${flow}-${field}-error`,
  };
}
