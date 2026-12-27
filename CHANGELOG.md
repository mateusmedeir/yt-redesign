# Changelog

## [0.6.0](https://github.com/mateusmedeir/yt-redesign/compare/v0.5.4...v0.6.0) (2026-12-27)


### New

* :sparkles: add sticky on scroll, a new settings menu and translated labels ([#30](https://github.com/mateusmedeir/yt-redesign/issues/30)) ([9601947](https://github.com/mateusmedeir/yt-redesign/commit/9601947f09ce935beb71ea874d62faec02ad917a))
* :sparkles: restore the channel page redesign through data-ytr hooks ([#33](https://github.com/mateusmedeir/yt-redesign/issues/33)) ([4ca5f8f](https://github.com/mateusmedeir/yt-redesign/commit/4ca5f8f07ea0c4dbfca588611c9103c6f628f116))
* :sparkles: show form errors under each field in the collection dialogs ([#21](https://github.com/mateusmedeir/yt-redesign/issues/21)) ([a4586cc](https://github.com/mateusmedeir/yt-redesign/commit/a4586cc738cdf790ca5ea0553438c38ccff72a93))


### Fixed

* :bug: fix form submission, labels and mult-select, block duplicate renames and add collection delete ([#12](https://github.com/mateusmedeir/yt-redesign/issues/12)) ([c0431a0](https://github.com/mateusmedeir/yt-redesign/commit/c0431a0ced851e93a6e564cf8160cc251182d6d7))
* :bug: fix the player switches and place the sticky player button before theater mode ([#17](https://github.com/mateusmedeir/yt-redesign/issues/17)) ([c1f5c27](https://github.com/mateusmedeir/yt-redesign/commit/c1f5c274f9d1f1337f71d3bd4ae7493aca9d6eb1))
* :bug: guard null derefs, fix the subscriptions channel selector and keep observers alive across SPA navigation ([#8](https://github.com/mateusmedeir/yt-redesign/issues/8)) ([d5c8956](https://github.com/mateusmedeir/yt-redesign/commit/d5c8956cee167874984a6a91f911a38aacaf6007))
* :bug: inline the extension icons so YouTube stops logging unsafe URL warnings ([#14](https://github.com/mateusmedeir/yt-redesign/issues/14)) ([0aed508](https://github.com/mateusmedeir/yt-redesign/commit/0aed5086a576b4b46fb6edc439d66069e8208994))
* :bug: parse reply counts in any locale, guard comment decoration and hide the native replies toggle ([#11](https://github.com/mateusmedeir/yt-redesign/issues/11)) ([7a88369](https://github.com/mateusmedeir/yt-redesign/commit/7a883694e9ffaf4a026490cbc12589df6e97926c))
* :bug: restore the sidebar on the current YouTube guide ([#6](https://github.com/mateusmedeir/yt-redesign/issues/6)) ([4c8d47f](https://github.com/mateusmedeir/yt-redesign/commit/4c8d47f69aa35cd8f48bf9110e0e2ab10e9dd6dd))
* :bug: tear down form listeners on unmount and harden dialog keyboard and backdrop handling ([#24](https://github.com/mateusmedeir/yt-redesign/issues/24)) ([d2de324](https://github.com/mateusmedeir/yt-redesign/commit/d2de324ae3a725239f3c26e71cf5d26d85a5b518))
* :lipstick: add light theme tokens and readable comment, channel card and chip colors ([#18](https://github.com/mateusmedeir/yt-redesign/issues/18)) ([c45ed09](https://github.com/mateusmedeir/yt-redesign/commit/c45ed09f7c203ecf3f458afdb8ef821751051e3b))
* :lipstick: center the player toggle knobs on the current YouTube player ([#19](https://github.com/mateusmedeir/yt-redesign/issues/19)) ([f7028bf](https://github.com/mateusmedeir/yt-redesign/commit/f7028bfd10c85619b998b0be96d9519416ec1a6f))
* :lipstick: fill the channels grid from left to right ([#9](https://github.com/mateusmedeir/yt-redesign/issues/9)) ([6b9bf50](https://github.com/mateusmedeir/yt-redesign/commit/6b9bf503bcb9aae14396e3009078f697aed2e8bd))
* :lipstick: match the collections channel cards to the design ([#10](https://github.com/mateusmedeir/yt-redesign/issues/10)) ([73d3f42](https://github.com/mateusmedeir/yt-redesign/commit/73d3f42b6c0c3621a00902f3f13f0829ef8d0bd2))
* :lipstick: restore the header search and buttons on the current masthead ([#13](https://github.com/mateusmedeir/yt-redesign/issues/13)) ([e440a94](https://github.com/mateusmedeir/yt-redesign/commit/e440a94f396944e5663f2a81f40c24d758dac212))
* :lipstick: restore the watch metadata on the current YouTube layout ([#15](https://github.com/mateusmedeir/yt-redesign/issues/15)) ([18124d3](https://github.com/mateusmedeir/yt-redesign/commit/18124d37ccfdcba5240553fe33b19c98a447c79a))
* :lock: replace innerHTML writes, escape selectors and gate fixtures for PII ([#7](https://github.com/mateusmedeir/yt-redesign/issues/7)) ([0051ce8](https://github.com/mateusmedeir/yt-redesign/commit/0051ce84aada7ad2d5ede5736e5044d5b7c50d6e))
