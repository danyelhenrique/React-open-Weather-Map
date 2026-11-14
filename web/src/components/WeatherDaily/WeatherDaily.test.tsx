import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import WeatherDaily from '.';

describe('<WeatherDaily />', () => {
    it('renders rounded temperatures for the day', () => {
        render(<WeatherDaily day="Sat, Nov 14" temp={23.4} min={18.6} max={27.2} />);
        expect(screen.getByText('Sat, Nov 14')).toBeInTheDocument();
        expect(screen.getByText('23°C')).toBeInTheDocument();
        expect(screen.getByText('19')).toBeInTheDocument();
        expect(screen.getByText('27')).toBeInTheDocument();
    });
});
