import { useEffect, useState } from "react";
import { fetchHandoffLink } from "../../infrastructure/api/capture.api";

export type HandoffLinkState =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly url: string }
  | { readonly status: "error" };

// Pide la liga al BFF al montar (solo se monta en escritorio). Si el componente
// se desmonta antes de que llegue, la petición se cancela.
export function useHandoffLink(): HandoffLinkState {
  const [state, setState] = useState<HandoffLinkState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    fetchHandoffLink(controller.signal)
      .then((url) => setState({ status: "ready", url }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });

    return () => controller.abort();
  }, []);

  return state;
}
