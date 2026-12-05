import type { ReactNode } from 'react';

import {
  IncodeProvider,
} from '@terramoda/features/identity-verification/client';

import '@incodetech/web/themes/light.css';
import '@incodetech/web/base.css';
import '@incodetech/web/flow/styles.css';

interface Props {
  children: ReactNode;
}

export default function VerificationLayout({
  children,
}: Props) {
  return (
    <IncodeProvider autoInitialize>
      {children}
    </IncodeProvider>
  );
}
