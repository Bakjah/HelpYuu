import { createContext, useContext } from 'react';

export const WorkerDataContext = createContext(null);

export function useWorkerData() {
  const context = useContext(WorkerDataContext);
  if (!context) {
    throw new Error('useWorkerData must be used inside WorkerDataProvider.');
  }
  return context;
}
