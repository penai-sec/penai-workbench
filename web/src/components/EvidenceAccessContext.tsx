import { createContext } from 'react';
export const EvidenceAccessContext = createContext<{ outputUrl: (id: number) => string; reportMediaUrl: (taskId: number, screenshotId: string) => string } | undefined>(undefined);
