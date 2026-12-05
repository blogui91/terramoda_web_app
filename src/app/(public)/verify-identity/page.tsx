import type { Metadata } from 'next';

import {
  VerificationView,
} from '@terramoda/features/identity-verification/client';

export const metadata: Metadata = {
  title: 'Verificación de identidad',
  description: 'Proceso de verificación de identidad',
};

export default function VerifyIdentityPage() {
  return <VerificationView />;
}
