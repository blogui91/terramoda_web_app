'use client';

import { useEffect, useRef } from 'react';

import type { FlowConfig } from '@incodetech/web/flow';
import type { FinishStatus } from '@incodetech/core/flow';

import { incodeConfig } from '../../infrastructure/incode/incode.config';

type FlowElement = HTMLElement & {
  config: FlowConfig;

  onFinish: (
    result?: FinishStatus
  ) => void;

  onError: (
    error?: string,
    errorCode?: number
  ) => void;
};

interface Props {
  token: string;

  onFinish: (
    result?: FinishStatus
  ) => void;

  onError: (
    error?: string,
    errorCode?: number
  ) => void;
}

export function IncodeFlow({
  token,
  onFinish,
  onError,
}: Props) {
  const containerRef =
    useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;

    let element: FlowElement | undefined;

    async function mount() {
      await import('@incodetech/web/flow');

      await customElements.whenDefined(
        'incode-flow'
      );

      if (disposed || !containerRef.current) {
        return;
      }

      element = document.createElement(
        'incode-flow'
      ) as FlowElement;

      element.config = {
        token,
        lang: incodeConfig.language,
        enableHome: true,
      };

      element.onFinish = (result) => {
        if (!disposed) {
          onFinish(result);
        }
      };

      element.onError = (error, errorCode) => {
        if (!disposed) {
          onError(error, errorCode);
        }
      };

      element.style.display = 'block';
      element.style.width = '100%';
      element.style.height = '100%';

      containerRef.current.appendChild(element);
    }

    void mount().catch(() => {
      if (!disposed) {
        onError('Failed to mount Incode Flow');
      }
    });

    return () => {
      disposed = true;

      element?.remove();
    };
  }, [token, onFinish, onError]);

  return (
    <div
      ref={containerRef}
      className="min-h-dvh w-full"
    />
  );
}
