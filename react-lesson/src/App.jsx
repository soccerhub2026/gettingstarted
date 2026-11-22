import { useEffect, useRef, useState } from 'react'
import './App.css'

const WEATHER_CODES = {
  0: { label: 'Clear sky', kind: 'clear' },
  1: { label: 'Mainly clear', kind: 'partly' },
  2: { label: 'Partly cloudy', kind: 'partly' },
  3: { label: 'Overcast', kind: 'cloudy' },
  45: { label: 'Fog', kind: 'fog' },
  48: { label: 'Rime fog', kind: 'fog' },
  51: { label: 'Light drizzle', kind: 'drizzle' },
  53: { label: 'Drizzle', kind: 'drizzle' },
  55: { label: 'Dense drizzle', kind: 'drizzle' },
  56: { label: 'Freezing drizzle', kind: 'drizzle' },
  57: { label: 'Dense freezing drizzle', kind: 'drizzle' },
  61: { label: 'Light rain', kind: 'rain' },
  63: { label: 'Rain', kind: 'rain' },
  65: { label: 'Heavy rain', kind: 'rain' },
  66: { label: 'Freezing rain', kind: 'rain' },
  67: { label: 'Heavy freezing rain', kind: 'rain' },
  71: { label: 'Light snow', kind: 'snow' },
  73: { label: 'Snow', kind: 'snow' },
  75: { label: 'Heavy snow', kind: 'snow' },
  77: { label: 'Snow grains', kind: 'snow' },
  80: { label: 'Light rain showers', kind: 'rain' },
  81: { label: 'Rain showers', kind: 'rain' },
  82: { label: 'Heavy rain showers', kind: 'rain' },
  85: { label: 'Snow showers', kind: 'snow' },
  86: { label: 'Heavy snow showers', kind: 'snow' },
  95: { label: 'Thunderstorm', kind: 'storm' },
  96: { label: 'Thunderstorm with hail', kind: 'storm' },
  99: { label: 'Thunderstorm with heavy hail', kind: 'storm' },
}

const CLOUD_PATH =
  'M21 39h28a11 11 0 0 0 0-22 15 15 0 0 0-29-2 12 12 0 0 0 1 24Z'

function getWeatherInfo(code, isDay) {
  if (code === 0 && !isDay) return { label: 'Clear night', kind: 'moon' }
  return WEATHER_CODES[code] ?? { label: 'Current conditions', kind: 'cloudy' }
}

function WeatherIcon({ code, isDay }) {
  const { label, kind } = getWeatherInfo(code, isDay)
  const hasCloud = !['clear', 'moon'].includes(kind)

  return (
    <svg
      className={`weather-icon weather-icon--${kind}`}
      viewBox="0 0 64 64"
      role="img"
      aria-label={label}
    >
      {(kind === 'clear' || (kind === 'partly' && isDay)) && (
        <g className="icon-sun">
          <circle cx="45" cy="19" r="8" />
          <path d="M45 5v4m0 20v4m14-14h-4M35 19h-4m24-10-3 3m-14 14-3 3m20 0-3-3M35 9l3 3" />
        </g>
      )}
      {(kind === 'moon' || (kind === 'partly' && !isDay)) && (
        <path className="icon-moon" d="M49 8a17 17 0 0 1-21 22A17 17 0 1 0 49 8Z" />
      )}
      {hasCloud && <path className="icon-cloud" d={CLOUD_PATH} />}
      {kind === 'fog' && (
        <path className="icon-precipitation" d="M15 47h34m-29 7h24" />
      )}
      {kind === 'drizzle' && (
        <path className="icon-precipitation" d="m25 46-2 4m13-4-2 4m13-4-2 4" />
      )}
      {kind === 'rain' && (
        <path className="icon-precipitation" d="m24 45-3 7m14-7-3 7m14-7-3 7" />
      )}
      {kind === 'snow' && (
        <g className="icon-precipitation">
          <path d="M24 45v8m-3-5 6 3m0-3-6 3m15-6v8m-3-5 6 3m0-3-6 3m15-6v8m-3-5 6 3m0-3-6 3" />
        </g>
      )}
      {kind === 'storm' && (
        <>
          <path className="icon-lightning" d="m36 41-8 12h7l-3 9 13-16h-8l4-5Z" />
          <path className="icon-precipitation" d="m20 46-2 5m31-5-2 5" />
        </>
      )}
    </svg>
  )
}

function App() {
  const [city, setCity] = useState('')
  const [locations, setLocations] = useState([])
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [weather, setWeather] = useState(null)
  const [unit, setUnit] = useState('celsius')
  const [isSearching, setIsSearching] = useState(false)
  const [isLoadingWeather, setIsLoadingWeather] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [weatherError, setWeatherError] = useState('')
  const searchController = useRef(null)

  async function handleSearch(event) {
    event.preventDefault()
    const query = city.trim()
    if (!query) {
      setSearchError('Enter a city name to search.')
      return
    }

    searchController.current?.abort()
    const controller = new AbortController()
    searchController.current = controller
    setIsSearching(true)
    setSearchError('')
    setLocations([])
    setSelectedLocation(null)
    setWeather(null)
    setWeatherError('')

    try {
      const params = new URLSearchParams({
        name: query,
        count: '5',
        language: 'en',
        format: 'json',
      })
      const response = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?${params}`,
        { signal: controller.signal },
      )
      if (!response.ok) throw new Error('City lookup failed. Please try again.')

      const data = await response.json()
      const matches = data.results ?? []
      if (matches.length === 0) {
        setSearchError(`No cities found for "${query}". Try another spelling.`)
        return
      }

      setLocations(matches)
      if (matches.length === 1) setSelectedLocation(matches[0])
    } catch (error) {
      if (!controller.signal.aborted) {
        setSearchError(
          error instanceof Error
            ? error.message
            : 'Could not search for that city. Please try again.',
        )
      }
    } finally {
      if (!controller.signal.aborted) setIsSearching(false)
    }
  }

  useEffect(() => {
    if (!selectedLocation) return undefined

    const controller = new AbortController()
    async function loadWeather() {
      setIsLoadingWeather(true)
      setWeatherError('')
      setWeather(null)

      try {
        const params = new URLSearchParams({
          latitude: String(selectedLocation.latitude),
          longitude: String(selectedLocation.longitude),
          current:
            'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
          timezone: 'auto',
          temperature_unit: unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
          wind_speed_unit: unit === 'fahrenheit' ? 'mph' : 'kmh',
        })
        const response = await fetch(
          `https://api.open-meteo.com/v1/forecast?${params}`,
          { signal: controller.signal },
        )
        if (!response.ok) {
          throw new Error('Weather service is unavailable. Please try again.')
        }

        const data = await response.json()
        if (!data.current) throw new Error('No current weather data was returned.')
        setWeather(data)
      } catch (error) {
        if (!controller.signal.aborted) {
          setWeatherError(
            error instanceof Error
              ? error.message
              : 'Could not load weather. Please try again.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingWeather(false)
      }
    }

    loadWeather()
    return () => controller.abort()
  }, [selectedLocation, unit])

  useEffect(
    () => () => searchController.current?.abort(),
    [],
  )

  const current = weather?.current
  const conditions = current
    ? getWeatherInfo(current.weather_code, current.is_day === 1)
    : null

  return (
    <main className="weather-app">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Weather home">
          <span className="brand-mark" aria-hidden="true">☼</span>
          <span>daylight</span>
        </a>
        <div className="unit-toggle" role="group" aria-label="Temperature units">
          <button
            type="button"
            className={unit === 'celsius' ? 'active' : ''}
            aria-pressed={unit === 'celsius'}
            onClick={() => setUnit('celsius')}
          >
            °C
          </button>
          <button
            type="button"
            className={unit === 'fahrenheit' ? 'active' : ''}
            aria-pressed={unit === 'fahrenheit'}
            onClick={() => setUnit('fahrenheit')}
          >
            °F
          </button>
        </div>
      </header>

      <section className="intro" aria-labelledby="page-title">
        <p className="eyebrow">YOUR WINDOW TO THE WEATHER</p>
        <h1 id="page-title">A little more sunshine in your day.</h1>
        <p className="intro-copy">
          Find the current conditions for any city around the world.
        </p>
        <form className="search-form" onSubmit={handleSearch}>
          <label className="visually-hidden" htmlFor="city-search">
            City name
          </label>
          <span className="search-symbol" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </span>
          <input
            id="city-search"
            type="search"
            placeholder="Search for a city..."
            autoComplete="off"
            value={city}
            onChange={(event) => setCity(event.target.value)}
          />
          <button type="submit" disabled={isSearching}>
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </form>
      </section>

      <section className="results" aria-live="polite">
        {searchError && <p className="notice notice--error" role="alert">{searchError}</p>}

        {locations.length > 1 && !selectedLocation && (
          <div className="location-picker">
            <p className="eyebrow">CHOOSE A LOCATION</p>
            <div className="location-list">
              {locations.map((location) => (
                <button
                  type="button"
                  className="location-option"
                  key={location.id ?? `${location.name}-${location.latitude}-${location.longitude}`}
                  onClick={() => setSelectedLocation(location)}
                >
                  <span>{location.name}</span>
                  <span>{[location.admin1, location.country].filter(Boolean).join(', ')}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {isLoadingWeather && (
          <p className="notice" role="status">Finding the latest conditions...</p>
        )}
        {weatherError && <p className="notice notice--error" role="alert">{weatherError}</p>}

        {weather && selectedLocation && current && conditions && (
          <article className="weather-card" aria-label={`Current weather for ${selectedLocation.name}`}>
            <div className="weather-heading">
              <div>
                <p className="eyebrow">CURRENT CONDITIONS</p>
                <h2>{selectedLocation.name}</h2>
                <p className="location-subtitle">
                  {[selectedLocation.admin1, selectedLocation.country].filter(Boolean).join(', ')}
                </p>
              </div>
              <WeatherIcon code={current.weather_code} isDay={current.is_day === 1} />
            </div>

            <div className="temperature-row">
              <p className="temperature">
                {Math.round(current.temperature_2m)}
                <span>{unit === 'fahrenheit' ? '°F' : '°C'}</span>
              </p>
              <p className="condition">{conditions.label}</p>
            </div>

            <div className="weather-details">
              <div>
                <span>Feels like</span>
                <strong>
                  {Math.round(current.apparent_temperature)}
                  {unit === 'fahrenheit' ? '°F' : '°C'}
                </strong>
              </div>
              <div>
                <span>Humidity</span>
                <strong>{current.relative_humidity_2m}%</strong>
              </div>
              <div>
                <span>Wind</span>
                <strong>
                  {Math.round(current.wind_speed_10m)} {weather.current_units.wind_speed_10m}
                </strong>
              </div>
            </div>

            <p className="updated-time">
              Local time {current.time?.split('T')[1]?.slice(0, 5)}
            </p>
          </article>
        )}
      </section>

      <footer className="footer">
        Current conditions worldwide <span aria-hidden="true">·</span> Powered by Open-Meteo
      </footer>
    </main>
  )
}

export default App
