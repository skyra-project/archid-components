# `@skyra/weather-helpers`

Very basic weather helper functions for several ArchId bots to ensure we do not duplicate code.

## Features

- Fetch current conditions, the nearest reporting area, and daily and hourly forecasts from wttr.in for a location and
  language.
- Distinguish unknown locations, rate limits, and timeouts through the returned `AsyncResult`. Requests have a
  two-second deadline.
- Map weather codes to condition names such as `LightSnow` or `HeavyRain`, convert Celsius to Kelvin, and convert wind
  speeds from km/h to m/s.

## Usage

You can use the functions exported from this package to interact with the [Weather API]("https://wttr.in").

```typescript
import { getWeatherData } from '@skyra/weather-helpers';

const result = await getWeatherData('Amsterdam', 'en-us');
console.log(result);
```

<details>
 <summary>Here is an example request</summary>

```json
{
	"current_condition": [
		{
			"FeelsLikeC": "-2",
			"FeelsLikeF": "28",
			"cloudcover": "75",
			"humidity": "80",
			"localObsDateTime": "2024-01-06 11:21 PM",
			"observation_time": "10:21 PM",
			"precipInches": "0.0",
			"precipMM": "0.0",
			"pressure": "1017",
			"pressureInches": "30",
			"temp_C": "2",
			"temp_F": "36",
			"uvIndex": "1",
			"visibility": "10",
			"visibilityMiles": "6",
			"weatherCode": "116",
			"weatherDesc": [
				{
					"value": "Partly cloudy"
				}
			],
			"weatherIconUrl": [
				{
					"value": ""
				}
			],
			"winddir16Point": "NNE",
			"winddirDegree": "30",
			"windspeedKmph": "22",
			"windspeedMiles": "14"
		}
	],
	"nearest_area": [
		{
			"areaName": [
				{
					"value": "Amsterdam"
				}
			],
			"country": [
				{
					"value": "Netherlands"
				}
			],
			"latitude": "52.374",
			"longitude": "4.890",
			"population": "741636",
			"region": [
				{
					"value": "North Holland"
				}
			],
			"weatherUrl": [
				{
					"value": ""
				}
			]
		}
	],
	"request": [
		{
			"query": "Lat 52.37 and Lon 4.90",
			"type": "LatLon"
		}
	],
	"weather": []
}
```

</details>
