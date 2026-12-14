#!/bin/sh
set -eu
docker version >/dev/null
owned() {
  kind=$1
  name=$2
  case "$kind" in
    volume) format='{{index .Labels "iwy.lab"}}' ;;
    *) format='{{index .Config.Labels "iwy.lab"}}' ;;
  esac
  if ! label=$(docker "$kind" inspect -f "$format" "$name" 2>/dev/null); then
    return 1
  fi
  if [ "$label" != 004 ]; then
    echo "Refusing to modify $kind $name without the lab label" >&2
    exit 1
  fi
}
case "$1" in
  stop)
    if owned container "$2"; then docker container rm -f "$2"; fi ;;
  volume)
    if ! owned volume iwy004-visits; then
      docker volume create --label iwy.lab=004 iwy004-visits
    fi
    owned volume iwy004-visits ;;
  reset)
    if owned volume iwy004-visits; then docker volume rm iwy004-visits; fi
    for tag in iwy004-notice:local iwy004-dispatch:local; do
      if owned image "$tag"; then docker image rm "$tag"; fi
    done ;;
  *) exit 2 ;;
esac
