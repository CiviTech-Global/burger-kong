'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
/** The shop front's own parts, which staff don't need while they work. */
export const ShopFront = ({ children }: { children: ReactNode }) => (usePathname().startsWith('/admin') ? null : children);
