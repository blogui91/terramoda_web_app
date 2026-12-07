export interface IncodeSdkPort {
  initialize(): Promise<void>;
  activateSession(token: string): Promise<void>;
}
