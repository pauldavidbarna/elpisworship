import { createContext, useContext } from 'react';
import type Lenis from 'lenis';

// The running smooth-scroll instance, or null when it's off (reduced motion, /admin).
export const LenisContext = createContext<Lenis | null>(null);

export const useLenis = () => useContext(LenisContext);
