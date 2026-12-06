import { lazy, Suspense, useState } from 'react';
import { MdAutoAwesome } from 'react-icons/md';

import { Launcher } from './styles';

// The panel pulls in Markdown rendering; load it only when the user opens the assistant.
const AssistantPanel = lazy(() => import('./AssistantPanel'));

export default function Assistant() {
    const [open, setOpen] = useState(false);
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            {!open && (
                <Launcher
                    type="button"
                    onClick={() => {
                        setLoaded(true);
                        setOpen(true);
                    }}
                    onMouseEnter={() => void import('./AssistantPanel')}
                >
                    <MdAutoAwesome /> Ask Nimbus
                </Launcher>
            )}
            {/* Stays mounted after the first open so the conversation survives closing the drawer. */}
            {loaded && (
                <Suspense fallback={null}>
                    <AssistantPanel open={open} onClose={() => setOpen(false)} />
                </Suspense>
            )}
        </>
    );
}
