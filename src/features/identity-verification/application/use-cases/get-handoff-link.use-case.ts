import { buildHandoffLink } from "../../domain/handoff-link";
import type { HandoffLinkOutcome } from "../dto/handoff-link-outcome";
import type { LinkTokenStore } from "../ports/link-token-store";

// Entrega la liga del empleado para mostrarla como QR en escritorio. El origen
// viene de configuración (nunca del navegador) para que nadie pueda hacer que
// el QR apunte a otro sitio.
export class GetHandoffLinkUseCase {
  constructor(
    private readonly links: LinkTokenStore,
    private readonly appOrigin: string,
  ) {}

  async execute(): Promise<HandoffLinkOutcome> {
    const linkToken = await this.links.read();

    if (!linkToken) return { kind: "no-link" };

    const url = buildHandoffLink(this.appOrigin, linkToken);

    return url === null ? { kind: "no-link" } : { kind: "ready", url };
  }
}
