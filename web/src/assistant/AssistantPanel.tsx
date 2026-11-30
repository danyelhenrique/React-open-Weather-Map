import { useState } from 'react';
import { MdAutoAwesome, MdClose, MdDeleteSweep } from 'react-icons/md';

import ChatView from './ChatView';
import DocumentsView from './DocumentsView';
import { Drawer, Header, IconButton, Launcher, Tab, Tabs } from './styles';
import { useChat } from './useChat';

type View = 'chat' | 'documents';

export default function AssistantPanel() {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<View>('chat');
    const chat = useChat();

    if (!open) {
        return (
            <Launcher type="button" onClick={() => setOpen(true)}>
                <MdAutoAwesome /> Ask Nimbus
            </Launcher>
        );
    }

    return (
        <Drawer aria-label="AI assistant">
            <Header>
                <MdAutoAwesome />
                <h2>Nimbus</h2>
                {view === 'chat' && (
                    <IconButton type="button" aria-label="Clear conversation" onClick={chat.reset}>
                        <MdDeleteSweep />
                    </IconButton>
                )}
                <IconButton type="button" aria-label="Close assistant" onClick={() => setOpen(false)}>
                    <MdClose />
                </IconButton>
            </Header>
            <Tabs role="tablist">
                <Tab
                    role="tab"
                    aria-selected={view === 'chat'}
                    $active={view === 'chat'}
                    onClick={() => setView('chat')}
                >
                    <span>Chat</span>
                </Tab>
                <Tab
                    role="tab"
                    aria-selected={view === 'documents'}
                    $active={view === 'documents'}
                    onClick={() => setView('documents')}
                >
                    <span>Documents</span>
                </Tab>
            </Tabs>
            {view === 'chat' ? <ChatView chat={chat} /> : <DocumentsView />}
        </Drawer>
    );
}
