<div align="center">

<img src="https://github.com/NM-EEA-Y.png" width="15%" alt="Skyra Logo">

# ArchId Network Components

**A collection of shared utilities for the ArchId Network**

[![GitHub](https://img.shields.io/github/license/skyra-project/archid-components)](https://github.com/skyra-project/archid-components/blob/main/LICENSE.md)
[![codecov](https://codecov.io/gh/skyra-project/archid-components/branch/main/graph/badge.svg?token=CJP65GQC8K)](https://codecov.io/gh/skyra-project/archid-components)

**Packages**

[![npm](https://img.shields.io/npm/v/@skyra/env-utilities?color=crimson&logo=npm&style=flat-square&label=@skyra/env-utilities)](https://www.npmjs.com/package/@skyra/env-utilities)
[![npm](https://img.shields.io/npm/v/@skyra/http-framework?color=crimson&logo=npm&style=flat-square&label=@skyra/http-framework)](https://www.npmjs.com/package/@skyra/http-framework)
[![npm](https://img.shields.io/npm/v/@skyra/http-framework-i18n?color=crimson&logo=npm&style=flat-square&label=@skyra/http-framework-i18n)](https://www.npmjs.com/package/@skyra/http-framework-i18n)
[![npm](https://img.shields.io/npm/v/@skyra/i18next-backend?color=crimson&logo=npm&style=flat-square&label=@skyra/i18next-backend)](https://www.npmjs.com/package/@skyra/i18next-backend)
[![npm](https://img.shields.io/npm/v/@skyra/i18next-type-generator?color=crimson&logo=npm&style=flat-square&label=@skyra/i18next-type-generator)](https://www.npmjs.com/package/@skyra/i18next-type-generator)
[![npm](https://img.shields.io/npm/v/@skyra/influx-utilities?color=crimson&logo=npm&style=flat-square&label=@skyra/influx-utilities)](https://www.npmjs.com/package/@skyra/influx-utilities)
[![npm](https://img.shields.io/npm/v/@skyra/logger?color=crimson&logo=npm&style=flat-square&label=@skyra/logger)](https://www.npmjs.com/package/@skyra/logger)
[![npm](https://img.shields.io/npm/v/@skyra/reddit-helpers?color=crimson&logo=npm&style=flat-square&label=@skyra/reddit-helpers)](https://www.npmjs.com/package/@skyra/reddit-helpers)
[![npm](https://img.shields.io/npm/v/@skyra/safe-fetch?color=crimson&logo=npm&style=flat-square&label=@skyra/safe-fetch)](https://www.npmjs.com/package/@skyra/safe-fetch)
[![npm](https://img.shields.io/npm/v/@skyra/shared-http-pieces?color=crimson&logo=npm&style=flat-square&label=@skyra/shared-http-pieces)](https://www.npmjs.com/package/@skyra/shared-http-pieces)
[![npm](https://img.shields.io/npm/v/@skyra/shared-influx-pieces?color=crimson&logo=npm&style=flat-square&label=@skyra/shared-influx-pieces)](https://www.npmjs.com/package/@skyra/shared-influx-pieces)
[![npm](https://img.shields.io/npm/v/@skyra/start-banner?color=crimson&logo=npm&style=flat-square&label=@skyra/start-banner)](https://www.npmjs.com/package/@skyra/start-banner)
[![npm](https://img.shields.io/npm/v/@skyra/twitch-helpers?color=crimson&logo=npm&style=flat-square&label=@skyra/twitch-helpers)](https://www.npmjs.com/package/@skyra/twitch-helpers)
[![npm](https://img.shields.io/npm/v/@skyra/weather-helpers?color=crimson&logo=npm&style=flat-square&label=@skyra/weather-helpers)](https://www.npmjs.com/package/@skyra/weather-helpers)

</div>

## Features

- **Discord interactions:** Build slash commands, context menus, and component handlers with the
  [HTTP framework](./packages/http-framework). Add a localized `/info` command and Sentry error listeners with
  [shared HTTP pieces](./packages/shared-http-pieces).
- **Localization:** [Load translation files](./packages/i18next-backend),
  [generate TypeScript types](./packages/i18next-type-generator) from their keys, and
  [localize Discord commands and replies](./packages/http-framework-i18n).
- **Bot analytics:** [Query and write InfluxDB points](./packages/influx-utilities), or use the
  [Discord analytics listeners](./packages/shared-influx-pieces) to track command usage and guild counts.
- **API clients:** [Handle fetch failures as results](./packages/safe-fetch), or use helpers for
  [Reddit posts](./packages/reddit-helpers), [Twitch streams and webhooks](./packages/twitch-helpers), and
  [weather forecasts](./packages/weather-helpers).
- **Configuration and console output:** [Parse environment variables](./packages/env-utilities),
  [log messages by severity](./packages/logger), and [build a CLI startup banner](./packages/start-banner).

## Buy us some doughnuts

Skyra Project is open source and always will be, even if we don't get donations. That said, we know there are amazing
people who may still want to donate just to show their appreciation. Thanks you very much in advance!

We accept donations through Patreon, BitCoin, Ethereum, and Litecoin. You can use the buttons below to donate through
your method of choice.

| Donate With |         QR         |                        Address                         |
| :---------: | :----------------: | :----------------------------------------------------: |
|   Patreon   | ![PatreonImage][]  |                 [Click Here][patreon]                  |
|   PayPal    |  ![PayPalImage][]  |                  [Click Here][paypal]                  |
|   BitCoin   | ![BitcoinImage][]  |     [3JNzCHMTFtxYFWBnVtDM9Tt34zFbKvdwco][bitcoin]      |
|  Ethereum   | ![EthereumImage][] | [0xcB5EDB76Bc9E389514F905D9680589004C00190c][ethereum] |
|  Litecoin   | ![LitecoinImage][] |     [MNVT1keYGMfGp7vWmcYjCS8ntU8LNvjnqM][litecoin]     |

## Contributors

Please make sure to read the [Contributing Guide][contributing] before making a pull request.

Thank you to all the people who already contributed to Skyra Project!

<a href="https://github.com/skyra-project/archid-components/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=skyra-project/archid-components" />
</a>

[contributing]: https://github.com/skyra-project/.github/blob/main/.github/CONTRIBUTING.md
[bitcoin]: bitcoin:3JNzCHMTFtxYFWBnVtDM9Tt34zFbKvdwco?amount=0.01&label=Skyra%20Discord%20Bot
[bitcoinimage]: https://cdn.skyra.pw/gh-assets/bitcoin.png
[ethereum]: ethereum:0xcB5EDB76Bc9E389514F905D9680589004C00190c?amount=0.01&label=Skyra%20Discord%20Bot
[ethereumimage]: https://cdn.skyra.pw/gh-assets/ethereum.png
[litecoin]: litecoin:MNVT1keYGMfGp7vWmcYjCS8ntU8LNvjnqM?amount=0.01&label=Skyra%20Discord%20Bot
[litecoinimage]: https://cdn.skyra.pw/gh-assets/litecoin.png
[patreon]: https://donate.skyra.pw/patreon
[patreonimage]: https://cdn.skyra.pw/gh-assets/patreon.png
[paypal]: https://donate.skyra.pw/paypal
[paypalimage]: https://cdn.skyra.pw/gh-assets/paypal.png
