import { useState, type FormEvent } from 'react';
import { FaSpinner } from 'react-icons/fa';
import { MdLocationOn, MdSearch } from 'react-icons/md';

import { useWeather } from '../../providers/WeatherProvider';
import { Button, ChangeLocal, Container, FailToGetData, Input, InputSearch } from './styles';

export default function Search() {
    const [city, setCity] = useState('');
    const { load, status, error } = useWeather();
    const loading = status === 'loading';

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        const query = city.trim();
        if (!query) return;
        await load({ city: query });
        setCity('');
    }

    return (
        <Container>
            <ChangeLocal>
                <button type="button" aria-hidden tabIndex={-1}>
                    <MdLocationOn />
                </button>
                <p>Change Location</p>
            </ChangeLocal>
            <form onSubmit={onSubmit}>
                <InputSearch>
                    <Input aria-label="City" value={city} onChange={e => setCity(e.target.value)} />
                    <Button type="submit" $loading={loading} aria-label="Search">
                        {loading ? <FaSpinner /> : <MdSearch />}
                    </Button>
                </InputSearch>
            </form>
            {status === 'error' && (
                <FailToGetData role="alert">
                    <p>{error ?? 'Please check if the city name is correct.'}</p>
                </FailToGetData>
            )}
        </Container>
    );
}
