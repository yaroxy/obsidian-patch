import type { Plugin } from 'obsidian';

type VaultOption = 'folder' | 'cssPath' | 'css';
export interface PublisherController {
  preferences: Record<VaultOption, string>;
  setPreference(key: VaultOption, value: string): void;
  openGuide(): void;
}
export function registerPatchPublisher(plugin: Plugin): PublisherController;
