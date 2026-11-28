import { useState } from 'react';
import { MdAutoAwesome, MdClose, MdDeleteSweep } from 'react-icons/md';

import ChatView from './ChatView';
import { Drawer, Header, IconButton, Launcher } from './styles';
import { useChat } from './useChat';

export default function AssistantPanel() {
    const [open, setOpen] = useState(false);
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
                <IconButton type="button" aria-label="Clear conversation" onClick={chat.reset}>
                    <MdDeleteSweep />
                </IconButton>
                <IconButton type="button" aria-label="Close assistant" onClick={() => setOpen(false)}>
                    <MdClose />
                </IconButton>
            </Header>
            <ChatView chat={chat} />
        </Drawer>
    );
}
