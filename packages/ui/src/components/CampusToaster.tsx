'use client';

import { GooeyToaster } from 'goey-toast';
import 'goey-toast/styles.css';

export const CampusToaster = () => (
  <GooeyToaster
    position="bottom-right"
    theme="light"
    preset="smooth"
    closeButton="top-right"
    sound={false}
    showTimestamp={false}
  />
);
