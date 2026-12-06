import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import Assistant from './Assistant';

describe('<Assistant />', () => {
    it('lazy-loads the panel on open and keeps it mounted when closed', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ documents: [] }))));
        render(<Assistant />);
        expect(screen.queryByLabelText('AI assistant')).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /ask nimbus/i }));
        expect(await screen.findByLabelText('AI assistant', {}, { timeout: 10_000 })).toBeVisible();

        fireEvent.click(screen.getByRole('button', { name: /close assistant/i }));
        expect(screen.getByLabelText('AI assistant', { selector: 'aside' })).not.toBeVisible();
        expect(screen.getByRole('button', { name: /ask nimbus/i })).toBeInTheDocument();
        vi.unstubAllGlobals();
    });
});
