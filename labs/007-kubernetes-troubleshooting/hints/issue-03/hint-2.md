Inspect `./k get endpointslices -l kubernetes.io/service-name=fares -o yaml`, then ask `probe` to request the advertised IP and port using `wget`. Compare with the startup log.
