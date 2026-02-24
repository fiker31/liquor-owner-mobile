import { Asset } from 'expo-asset';
import * as Font from 'expo-font';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useState } from 'react';

type BootstrapState = {
  isReady: boolean;
  stage: string;
};

const STARTUP_ASSETS = [
  require('../../assets/images/splash-icon.png'),
  require('../../assets/images/icon.png'),
];

export function useAppBootstrap(): BootstrapState {
  const [isReady, setIsReady] = useState(false);
  const [stage, setStage] = useState('Preparing app...');

  useEffect(() => {
    let isMounted = true;

    async function bootstrap() {
      try {
        setStage('Loading fonts...');
        await Font.loadAsync(MaterialCommunityIcons.font);

        setStage('Loading assets...');
        await Asset.loadAsync(STARTUP_ASSETS);
      } catch {
        // Continue startup even if preload fails in development.
      } finally {
        if (isMounted) {
          setStage('Starting...');
          setIsReady(true);
        }
      }
    }

    bootstrap();

    return () => {
      isMounted = false;
    };
  }, []);

  return { isReady, stage };
}
