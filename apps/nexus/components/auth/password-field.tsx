'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Input, Label } from '@campuz360/ui';

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
  errorId?: string;
  error?: string | null;
}

export function PasswordField({ id, label, errorId, error, className, ...props }: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id}>{label}</Label>
        <button
          type="button"
          className="text-xs font-semibold text-blue hover:text-primary-dark"
          onClick={() => setIsVisible((current) => !current)}
          aria-pressed={isVisible}
        >
          {isVisible ? 'Hide' : 'Show'}
        </button>
      </div>
      <Input
        id={id}
        type={isVisible ? 'text' : 'password'}
        className={className}
        {...props}
      />
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
