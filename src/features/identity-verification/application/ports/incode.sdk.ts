export interface IncodeSdk {
  initialize(): Promise<void>;
  activateSession(token: string): Promise<void>;
}
