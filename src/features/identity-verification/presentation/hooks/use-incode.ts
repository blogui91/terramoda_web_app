'use client';

import { useContext } from 'react';

import { IncodeContext } from '../context/incode.context';

export function useIncode() {
  const context = useContext(IncodeContext);

  if (!context) {
    throw new Error(
      'useIncode must be used within IncodeProvider'
    );
  }

  return context;
}
