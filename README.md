# Tempt_Cafe

## Remote browser check (Browserless)

`scripts/browserless-check.mjs` opens one public page in a managed Browserless Chrome and prints its title and HTTP status. It reads the token only from `BROWSERLESS_TOKEN`.

1. Create a token in the [Browserless dashboard](https://browserless.io/account/).
2. Set it in the environment of the process that runs the check, for example `$env:BROWSERLESS_TOKEN='...'` in PowerShell, or `export BROWSERLESS_TOKEN=...` on the VM. `.env` lists the variable but is not loaded by this script.
3. Run:

   ```bash
   npm run browserless:check
   npm run browserless:check -- https://example.com/
   ```

The endpoint is `wss://production-sfo.browserless.io`. Change the `ENDPOINT` constant in the script to use another [region](https://docs.browserless.io/baas/connection-url-patterns#regional-endpoints). The token stays out of logs and out of the repo.