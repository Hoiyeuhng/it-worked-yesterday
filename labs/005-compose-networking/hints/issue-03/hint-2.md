In `exercise/`, run `docker compose stop db`. Compare `/live` and `/ready` on port 18505, wait for several probes, then run `docker compose ps -a`. Restore with `docker compose up -d`.
