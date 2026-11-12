import axios from 'axios';

// const api = axios.create({
//     baseURL: `https://api.openweathermap.org/data/2.5/forecast/daily?lat=${latitude}&lon=${longitude}&units=metric&cnt=7&appid=${process.env.REACT_APP_OPENWEATHER_API_KEY}`
// })

export const geoLocalization = (latitude, longitude) => {
    const api = axios.create({
        baseURL: `https://api.openweathermap.org/data/2.5/forecast/daily?lat=${latitude}&lon=${longitude}&units=metric&cnt=7&appid=${process.env.REACT_APP_OPENWEATHER_API_KEY}`,
    });
    return api.get();
};

export const Search = input => {
    const api = axios.create({
        baseURL: `https://api.openweathermap.org/data/2.5/forecast/daily?q=${input}&units=metric&cnt=7&appid=${process.env.REACT_APP_OPENWEATHER_API_KEY}`,
    });
    return api.get();
};

export const defaultLocalization = () => {
    const api = axios.create({
        baseURL: `https://api.openweathermap.org/data/2.5/forecast/daily?q=rio+de+janeiro&units=metric&cnt=7&appid=${process.env.REACT_APP_OPENWEATHER_API_KEY}`,
    });
    return api.get();
};

// export default api
