import type { ReactNode } from "react";

import "@incodetech/web/themes/light.css";
import "@incodetech/web/base.css";
import "@incodetech/web/selfie/styles.css";
import "@incodetech/web/phone/styles.css";
import "@incodetech/web/email/styles.css";
import "@incodetech/web/id/styles.css";
import "@incodetech/web/signature/styles.css";

export default function OrchestratorLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
