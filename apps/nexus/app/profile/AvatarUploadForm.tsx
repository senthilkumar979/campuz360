'use client';

import { useRef, useState, useTransition } from 'react';
import { Button, DialogFormFooter, Input, Label } from '@campuz360/ui';
import { gooeyToast } from 'goey-toast';
import {
  AVATAR_ERROR_MESSAGES,
  MAX_AVATAR_BYTES,
  isAvatarErrorCode,
  validateAvatarMetadata,
} from '../../lib/avatar';
import { uploadAvatarAction } from './actions';

async function convertImageToWebp(file: File): Promise<File> {
  if (file.type === 'image/webp') return file;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('conversion_failed'));
      el.src = objectUrl;
    });

    const width = img.naturalWidth;
    const height = img.naturalHeight;
    if (!width || !height) throw new Error('conversion_failed');

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('conversion_failed');
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.9);
    });
    if (!blob || blob.type !== 'image/webp' || blob.size <= 0) {
      throw new Error('conversion_failed');
    }
    if (blob.size > MAX_AVATAR_BYTES) {
      throw new Error('file_too_large');
    }

    return new File([blob], 'avatar.webp', { type: 'image/webp' });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AvatarUploadForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [isConverting, setIsConverting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const isProcessing = isConverting || isPending;

  const toastAvatarError = (message: string) => {
    setClientError(message);
    gooeyToast.error('Could not upload avatar', {
      description: message,
      action: {
        label: 'Retry',
        onClick: () => formRef.current?.requestSubmit(),
      },
    });
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClientError(null);

    const file = fileInputRef.current?.files?.[0];
    if (!file) {
      toastAvatarError(AVATAR_ERROR_MESSAGES.missing_file);
      return;
    }

    const metadataError = validateAvatarMetadata(file.type, file.size);
    if (metadataError) {
      toastAvatarError(AVATAR_ERROR_MESSAGES[metadataError]);
      return;
    }

    const toastId = gooeyToast('Preparing avatar', {
      description: 'Converting the photo to WebP.',
      showProgress: true,
      duration: Infinity,
    });
    gooeyToast.update(toastId, { progress: 0.25 });

    setIsConverting(true);
    let webpFile: File;
    try {
      webpFile = await convertImageToWebp(file);
      gooeyToast.update(toastId, {
        title: 'Uploading avatar',
        description: 'Saving the converted photo.',
        progress: 0.65,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const code = isAvatarErrorCode(message) ? message : 'conversion_failed';
      gooeyToast.dismiss(toastId);
      toastAvatarError(AVATAR_ERROR_MESSAGES[code]);
      return;
    } finally {
      setIsConverting(false);
    }

    const formData = new FormData();
    formData.set('avatar', webpFile, 'avatar.webp');
    if (file.type !== 'image/webp') {
      formData.set('originalFile', file, file.name);
    }

    startTransition(async () => {
      try {
        await uploadAvatarAction(formData);
      } catch (err) {
        if (
          err &&
          typeof err === 'object' &&
          'digest' in err &&
          typeof (err as { digest?: unknown }).digest === 'string' &&
          (err as { digest: string }).digest.startsWith('NEXT_REDIRECT')
        ) {
          throw err;
        }
        gooeyToast.dismiss(toastId);
        toastAvatarError(AVATAR_ERROR_MESSAGES.upload_failed);
      }
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-2">
        <Label htmlFor="avatarFile">Profile avatar</Label>
        <Input
          ref={fileInputRef}
          id="avatarFile"
          name="avatarFile"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
          disabled={isProcessing}
          aria-describedby="avatarFileHelp"
          aria-invalid={Boolean(clientError)}
          onChange={() => setClientError(null)}
        />
        <p id="avatarFileHelp" className="text-mut">
          JPEG, PNG, or WebP. Max 5 MB. Converted to WebP before upload.
        </p>
      </div>
      {clientError ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-danger">
          {clientError}
        </p>
      ) : null}
      <DialogFormFooter
        primary={
          <Button type="submit" disabled={isProcessing}>
            {isProcessing ? 'Uploading...' : 'Upload avatar'}
          </Button>
        }
      />
    </form>
  );
}
