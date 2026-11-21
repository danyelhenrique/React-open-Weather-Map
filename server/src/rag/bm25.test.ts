import { describe, expect, it } from 'vitest';

import { Bm25Index, tokenize } from './bm25.js';

describe('tokenize', () => {
    it('lowercases, strips accents and drops stopwords', () => {
        expect(tokenize('Previsão do TEMPO para São Paulo')).toEqual(['previsao', 'tempo', 'sao', 'paulo']);
    });
});

describe('Bm25Index', () => {
    const index = new Bm25Index();
    index.add('1', 'El Niño increases rainfall in southern Brazil');
    index.add('2', 'La Niña brings drought to southern Brazil');
    index.add('3', 'Heat index combines temperature and humidity');

    it('ranks documents containing the rare query term first', () => {
        const [top] = index.search('what does La Niña cause?', 3);
        expect(top?.id).toBe('2');
    });

    it('returns nothing for unknown terms', () => {
        expect(index.search('volcano', 5)).toEqual([]);
    });

    it('supports filters and removal', () => {
        expect(index.search('southern brazil', 5, id => id !== '1').map(r => r.id)).toEqual(['2']);
        index.remove('2');
        expect(index.size).toBe(2);
        expect(index.search('drought', 5)).toEqual([]);
    });
});
