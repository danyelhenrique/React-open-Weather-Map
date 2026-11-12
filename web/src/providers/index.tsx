import { createContext, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- typed in the weather client refactor
type ForecastState = any;

export const ApiContex = createContext<[ForecastState, Dispatch<SetStateAction<ForecastState>>]>([
    undefined,
    () => undefined,
]);

export function ApiProviders({ children }: { children: ReactNode }) {
    const state = useState<ForecastState>();
    return <ApiContex.Provider value={state}>{children}</ApiContex.Provider>;
}
