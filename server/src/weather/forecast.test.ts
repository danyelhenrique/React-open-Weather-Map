import { describe, expect, it } from 'vitest';

import { aggregateDaily, type OwmForecastItem } from './forecast.js';

function slot(iso: string, temp: number, description = 'clear sky'): OwmForecastItem {
    return {
        dt: Date.parse(iso) / 1000,
        main: { temp, temp_min: temp - 1, temp_max: temp + 1, humidity: 60, pressure: 1012 },
        wind: { speed: 3 },
        weather: [{ description, icon: description === 'rain' ? '10d' : '01d' }],
    };
}

describe('aggregateDaily', () => {
    it('groups 3-hour slots by calendar day and computes min/max/mean', () => {
        const days = aggregateDaily([
            slot('2026-11-14T09:00:00Z', 20),
            slot('2026-11-14T12:00:00Z', 26),
            slot('2026-11-15T12:00:00Z', 18),
        ]);
        expect(days).toHaveLength(2);
        expect(days[0]).toMatchObject({ date: '2026-11-14', min: 19, max: 27, temp: 23 });
        expect(days[1]).toMatchObject({ date: '2026-11-15', min: 17, max: 19, temp: 18 });
    });

    it('applies the city timezone offset before bucketing', () => {
        // 01:00 UTC is still the previous day in Rio (UTC-3)
        const days = aggregateDaily([slot('2026-11-15T01:00:00Z', 22)], -3 * 3600);
        expect(days[0]?.date).toBe('2026-11-14');
    });

    it('picks the most frequent description and its icon', () => {
        const days = aggregateDaily([
            slot('2026-11-14T09:00:00Z', 20, 'rain'),
            slot('2026-11-14T12:00:00Z', 20, 'rain'),
            slot('2026-11-14T15:00:00Z', 20, 'clear sky'),
        ]);
        expect(days[0]).toMatchObject({ description: 'rain', icon: '10d' });
    });

    it('returns days in chronological order', () => {
        const days = aggregateDaily([slot('2026-11-16T12:00:00Z', 1), slot('2026-11-14T12:00:00Z', 1)]);
        expect(days.map(d => d.date)).toEqual(['2026-11-14', '2026-11-16']);
    });
});
