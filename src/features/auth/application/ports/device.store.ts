export interface DeviceStore {
  getOrCreateDeviceId(): Promise<string>;
}
