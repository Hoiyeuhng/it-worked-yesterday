#!/bin/sh
set -eu
docker run -d --name iwy004-dispatch --label iwy.lab=004 \
  --publish 127.0.0.1:18404:8000 \
  --env DEPOT=Harbor \
  iwy004-dispatch:local
