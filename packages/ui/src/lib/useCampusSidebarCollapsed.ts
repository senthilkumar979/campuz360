'use client';

import { useLayoutEffect, useState } from 'react';
import {
  applyCampusSidebarCollapsed,
  readCampusSidebarCollapsed,
  writeCampusSidebarCollapsed,
} from './campus-nav';

export function useCampusSidebarCollapsed() {
  const [collapsed, setCollapsed] = useState(false);

  useLayoutEffect(() => {
    const next = readCampusSidebarCollapsed(window.localStorage);
    setCollapsed(next);
    applyCampusSidebarCollapsed(next);
    document.documentElement.setAttribute('data-campus-sidebar-ready', '');
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((value) => {
      const next = !value;
      writeCampusSidebarCollapsed(window.localStorage, next);
      return next;
    });
  };

  return { collapsed, toggleCollapsed };
}
