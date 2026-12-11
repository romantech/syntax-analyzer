import { createContext, type RefObject } from 'react';

// Route pages render their own Header, so retain the last tab across page mounts.
export const PreviousNavTab = createContext<RefObject<string | null> | undefined>(undefined);
