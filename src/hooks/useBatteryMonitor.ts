import {useEffect, useState} from 'react';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export interface BatteryState {
  supported: boolean;
  levelPercent: number | null;
  charging: boolean;
}

export function useBatteryMonitor(): BatteryState {
  const [state, setState] = useState<BatteryState>({
    supported: false,
    levelPercent: null,
    charging: false,
  });

  useEffect(() => {
    const nav = navigator as unknown as {
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    if (!nav.getBattery) return;

    let batteryRef: BatteryManagerLike | null = null;
    const sync = () => {
      if (!batteryRef) return;
      setState({
        supported: true,
        levelPercent: Math.round(batteryRef.level * 100),
        charging: batteryRef.charging,
      });
    };

    nav
      .getBattery()
      .then((bat) => {
        batteryRef = bat;
        sync();
        bat.addEventListener('levelchange', sync);
        bat.addEventListener('chargingchange', sync);
      })
      .catch(() => {});

    return () => {
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', sync);
        batteryRef.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  return state;
}
