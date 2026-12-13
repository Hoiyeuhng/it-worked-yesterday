In `exercise/`, inspect just the target with `docker compose exec report node -p "[process.env.PGHOST, process.env.PGPORT]"`. Compare it with `docker compose port db 5432`.
