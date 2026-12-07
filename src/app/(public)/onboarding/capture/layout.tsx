import type { ReactNode } from "react";

import "@incodetech/web/themes/light.css";
import "@incodetech/web/base.css";
import "@incodetech/web/flow/styles.css";

export default function CaptureLayout({ children }: { children: ReactNode }) {
  return children;
}
