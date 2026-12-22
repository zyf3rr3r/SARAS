# Start a configured SARAS checkout

For a fresh checkout, follow the [setup guide](RUN_SARAS.md). Use these commands when the dependencies, Laravel keys and dedicated development database are ready. Start each command block in a separate terminal at the repository root.

## Laravel API

```powershell
Set-Location server-backend
php artisan serve --host=127.0.0.1 --port=8000
```

Check [API health](http://127.0.0.1:8000/api/health). Laravel checks for the migrated `users.active_session_id` column at startup.

## Vite frontend

```powershell
pnpm exec vite --host 127.0.0.1
```

Open the URL Vite prints. Leave `VITE_API_URL` unset for the default proxy to Laravel. A frontend preview works without the API. Sign-in requires the API and an existing account.
