# VSG-CreateWelt Anticheat

Клиентский античит лаунчера VSG-CreateWelt для Minecraft 1.21.1 / NeoForge.

- `src/` — исходники `VSG-Anticheat.exe` (.NET 8, self-contained single-file).
- `blocklist.json` — список читов; встроен в exe как `EmbeddedResource` и поставляется отдельным ассетом.
- `whitelist.json` — доверенные моды сборки CreateWelt (SHA-256, имя файла, modid). Совпадение исключает мод из проверки.
- Удаление выполняется только при точном совпадении SHA-256/SHA-1 и `severity=critical`; совпадения по имени/modid уходят в карантин.
- `keys/public.ed25519` — публичный ключ Ed25519 (base64, raw 32 bytes). Приватный ключ хранится только в GitHub Actions Secret `ED25519_PRIVATE_KEY`.
- `.github/workflows/release.yml` — сборка, подпись и публикация релиза по тегу `ac-v*`.

## Релиз

```bash
git tag ac-v1.1.0
git push origin ac-v1.1.0
```

Ассеты релиза: `VSG-Anticheat.exe`, `VSG-Anticheat.exe.sig`, `anticheat.json`,
`blocklist.json`, `blocklist.json.sig`, `anticheat-latest.json`, `whitelist.json`.

## Проверка подписи

Подпись Ed25519 (detached) вычисляется над байтами файла. Публичный ключ —
`keys/public.ed25519`. Лаунчер проверяет подпись вшитым ключом
`src/main/keys.js` (`KEY_ID` = первые 16 hex SHA-256 от raw-ключа).
