import { useSyncExternalStore } from 'react';
import { audioManager } from './audioManager';
export function useAudioSettings() {
  const settings = useSyncExternalStore(audioManager.subscribe, audioManager.getSettings, audioManager.getSettings);
  return {
    settings,
    setEnabled: (value: boolean) => audioManager.setEnabled(value),
    setMusicVolume: (value: number) => audioManager.setMusicVolume(value),
    setSfxVolume: (value: number) => audioManager.setSfxVolume(value),
  };
}
