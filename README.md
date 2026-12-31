# uav-manager

Knows which drones exist. For each drone it connects the video to Wowza and starts the recording.

## Addresses

| Address | What it does |
|---|---|
| `GET /devices` | All the drones, with the live video link of each one |
| `GET /devices/{id}` | One drone |
| `POST /devices` | Adds a drone. The body is the same as in the config file |
| `DELETE /devices/{id}` | Removes a drone |
| `POST /webhooks` | Registers an address, `{"url": "http://..."}`. It is called when a drone is added or removed |
| `DELETE /webhooks` | Removes that address |

The drones and the webhooks are kept in memory. After a restart only the drones of the config file are back.

## Add a drone

To keep it after a restart, add it to `config/devices.config.json`:

```json
{
    "id": "uav-truck-01",
    "name": "Truck Tracking UAV",
    "state": "ACTIVE",
    "channels": [
        {
            "id": "truck-video",
            "type": "MULTIMEDIA",
            "state": "ACTIVE",
            "sourceUrl": "rtsp://host.docker.internal:8554/truck.ts"
        },
        {
            "id": "truck-telemetry",
            "type": "TELEMETRY",
            "state": "ACTIVE",
            "kafkaTopic": "telemetry-stream",
            "kafkaPartition": 1
        }
    ]
}
```

- `kafkaPartition` must be the partition that the simulator gives to this flight. The simulator gives
  the first free one, so the order of the flights matters.
- `kafkaTopic` is required, but today nobody uses it: `lts` reads the topic from its own settings.
- For a simulator flight, add the same drone id to `DroneIds` in simulator-proxy. Without it the
  telemetry has no drone id and is not saved in the archive.

## Recording

The recording starts right after a video is connected, so it also starts on every restart. Wowza saves
files of `RECORDING_MINUTES` minutes, 30 if it is not set. A file enters the archive only after it is
closed, so a short time is good for development and a long time for real flights.
If the recording cannot start, the live video still works.

Recordings are never deleted by the system. `archive-service` stops them when the disk is almost full.

## Settings

Copy `.env.example` to `.env` and fill it in. Never commit `.env`.

## Run

Normally it runs in Docker, see the `devops` repository. To run it without Docker, on port 3000:

```
npm install
npm run start:dev
```
