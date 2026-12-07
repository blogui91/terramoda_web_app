export interface LinkTokenStore {
  save(linkToken: string): Promise<void>;
  read(): Promise<string | null>;
  clear(): Promise<void>;
}
