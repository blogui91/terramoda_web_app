import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';

const configSchema = z.object({
  apiURL: z.string().url(),
  apiKey: z.string().min(1),
  configurationId: z.string().min(1),
});

const sessionSchema = z.object({
  token: z.string().min(1),
  interviewId: z.string().min(1),
});

export async function POST() {
  // Endpoint temporal para desarrollo local.
  if (process.env.NODE_ENV !== 'development') {
    return new NextResponse(null, {
      status: 404,
    });
  }

  const config = configSchema.safeParse({
    apiURL: process.env.NEXT_PUBLIC_INCODE_API_URL,
    apiKey: process.env.INCODE_API_KEY,
    configurationId:
      process.env.INCODE_CONFIGURATION_ID,
  });

  if (!config.success) {
    return NextResponse.json(
      {
        message: 'Missing Incode configuration',
      },
      {
        status: 500,
      }
    );
  }

  const {
    apiURL,
    apiKey,
    configurationId,
  } = config.data;

  try {
    const response = await fetch(
      `${apiURL.replace(/\/$/, '')}/omni/start`,
      {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'api-version': '1.0',
        },

        body: JSON.stringify({
          configurationId,
          language: 'es-MX',
        }),

        cache: 'no-store',

        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      console.error(
        '[Incode] Session creation failed:',
        response.status
      );

      return NextResponse.json(
        {
          message:
            'Failed to create Incode session',
        },
        {
          status: 502,
        }
      );
    }

    const data: unknown = await response.json();

    const session = sessionSchema.safeParse(data);

    if (!session.success) {
      console.error(
        '[Incode] Invalid session response'
      );

      return NextResponse.json(
        {
          message:
            'Invalid Incode session response',
        },
        {
          status: 502,
        }
      );
    }

    return NextResponse.json(
      session.data,
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      error.name === 'TimeoutError';

    console.error(
      '[Incode] Session request failed'
    );

    return NextResponse.json(
      {
        message: isTimeout
          ? 'Incode request timeout'
          : 'Incode integration error',
      },
      {
        status: isTimeout ? 504 : 502,
      }
    );
  }
}
