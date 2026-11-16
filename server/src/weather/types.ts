export interface DailyForecast {
    /** Local calendar day, `YYYY-MM-DD`. */
    date: string;
    min: number;
    max: number;
    /** Mean temperature over the day's samples. */
    temp: number;
    humidity: number;
    pressure: number;
    windSpeed: number;
    description: string;
    icon: string;
}

export interface Forecast {
    city: { name: string; country: string; lat: number; lon: number };
    current: {
        temp: number;
        feelsLike: number;
        humidity: number;
        pressure: number;
        windSpeed: number;
        description: string;
        icon: string;
    };
    days: DailyForecast[];
}

export type Location = { city: string } | { lat: number; lon: number };
