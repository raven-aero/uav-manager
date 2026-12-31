import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WOWZA_STREAM_EXTENSIONS, WOWZA_LOG_MESSAGES, WOWZA_CONFIG_KEYS, WOWZA_DEFAULTS, MILLISECONDS_IN_MINUTE, WOWZA_ENDPOINTS, WOWZA_HTTP_METHODS, WOWZA_ERROR_MESSAGES, WOWZA_HTTP_HEADERS, WOWZA_RECORDER_SETTINGS } from '../../common/constants/wowza.constants';
import { StartStreamOptions } from './interfaces/media-server.interface';
import { MediaServerService } from './media-server.service';


@Injectable()
export class WowzaMediaServerService extends MediaServerService {
    private readonly logger = new Logger(WowzaMediaServerService.name);

    constructor(private readonly configService: ConfigService) {
        super();
    }

    async startStream(options: StartStreamOptions): Promise<string> {
        const { streamName, sourceUrl } = options;

        const cleanStreamName = streamName.endsWith(WOWZA_STREAM_EXTENSIONS.STREAM_SUFFIX)
            ? streamName.slice(0, -WOWZA_STREAM_EXTENSIONS.STREAM_SUFFIX.length)
            : streamName;

        const streamFileName = `${cleanStreamName}${WOWZA_STREAM_EXTENSIONS.STREAM_SUFFIX}`;
        const activeStreamName = `${cleanStreamName}${WOWZA_STREAM_EXTENSIONS.ACTIVE_STREAM_SUFFIX}`;

        this.logger.log(
            WOWZA_LOG_MESSAGES.STARTING_STREAM(cleanStreamName, sourceUrl),
        );

        //Create stream file definition using the full file name (.stream)
        await this.createStreamFile(streamFileName, sourceUrl);

        // Trigger connect on the exact same stream file definition
        await this.connectStream(streamFileName);
        await this.startRecording(activeStreamName);

        const restHost = this.configService.get<string>(
            WOWZA_CONFIG_KEYS.HOST,
            WOWZA_DEFAULTS.HOST,
        );
        const host = this.configService.get<string>(
            WOWZA_CONFIG_KEYS.PLAYBACK_HOST,
            restHost,
        );
        const streamingPort = this.configService.get<number>(
            WOWZA_CONFIG_KEYS.STREAMING_PORT,
            WOWZA_DEFAULTS.STREAMING_PORT,
        );

        //Playback URL points to the live incoming stream name (.stream.stream)
        const playbackUrl = WOWZA_ENDPOINTS.PLAYBACK_HLS_URL(
            host,
            streamingPort,
            activeStreamName,
        );

        this.logger.log(
            WOWZA_LOG_MESSAGES.STREAM_LIVE(cleanStreamName, playbackUrl),
        );

        return playbackUrl;
    }

    async stopStream(streamName: string): Promise<void> {
        const cleanStreamName = streamName.endsWith(WOWZA_STREAM_EXTENSIONS.STREAM_SUFFIX)
            ? streamName.slice(0, -WOWZA_STREAM_EXTENSIONS.STREAM_SUFFIX.length)
            : streamName;

        const activeStreamName = `${cleanStreamName}${WOWZA_STREAM_EXTENSIONS.ACTIVE_STREAM_SUFFIX}`;

        this.logger.log(
            WOWZA_LOG_MESSAGES.STOPPING_STREAM(activeStreamName),
        );

        await this.disconnectStream(activeStreamName);
    }

    private async createStreamFile(streamName: string, rtspUri: string): Promise<void> {
        const path = WOWZA_ENDPOINTS.STREAM_FILES();
        const body = {
            name: streamName,
            serverName: WOWZA_DEFAULTS.SERVER_NAME,
            uri: rtspUri,
        };

        const response = await this.sendWowzaRequest(
            path,
            WOWZA_HTTP_METHODS.POST,
            body,
        );

        if (!response.ok && response.status !== HttpStatus.CONFLICT) {
            const errorText = await response.text();
            this.logger.warn(
                WOWZA_LOG_MESSAGES.WARN_CREATE_FAILED(streamName, errorText),
            );
        }
    }

    private async connectStream(streamFileName: string): Promise<void> {
        const path = WOWZA_ENDPOINTS.CONNECT_STREAM(streamFileName);
        const response = await this.sendWowzaRequest(
            path,
            WOWZA_HTTP_METHODS.PUT,
        );

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                WOWZA_ERROR_MESSAGES.CONNECT_FAILED(streamFileName, errorText),
            );
        }
    }

    // a failed recording must not stop the live stream
    private async startRecording(activeStreamName: string): Promise<void> {
        // Wowza closes the file after this time and starts a new one
        const recordingMinutes = Number(
            this.configService.get<string>(
                WOWZA_CONFIG_KEYS.RECORDING_MINUTES,
                String(WOWZA_DEFAULTS.RECORDING_MINUTES),
            ),
        );

        try {
            const response = await this.sendWowzaRequest(
                WOWZA_ENDPOINTS.STREAM_RECORDER(activeStreamName),
                WOWZA_HTTP_METHODS.POST,
                {
                    recorderName: activeStreamName,
                    ...WOWZA_RECORDER_SETTINGS,
                    segmentDuration: recordingMinutes * MILLISECONDS_IN_MINUTE,
                },
            );

            // conflict means the stream is already being recorded
            if (!response.ok && response.status !== HttpStatus.CONFLICT) {
                throw new Error(await response.text());
            }
            this.logger.log(WOWZA_LOG_MESSAGES.RECORDING_STARTED(activeStreamName));
        } catch (error) {
            this.logger.error(
                WOWZA_LOG_MESSAGES.RECORDING_FAILED(activeStreamName, error instanceof Error ? error.message : String(error)),
            );
        }
    }

    private async disconnectStream(activeStreamName: string): Promise<void> {
        const path = WOWZA_ENDPOINTS.DISCONNECT_STREAM(activeStreamName);
        const response = await this.sendWowzaRequest(
            path,
            WOWZA_HTTP_METHODS.PUT,
        );

        if (!response.ok && response.status !== HttpStatus.NOT_FOUND) {
            const errorText = await response.text();
            this.logger.warn(
                WOWZA_LOG_MESSAGES.WARN_DISCONNECT_FAILED(activeStreamName, errorText),
            );
        }
    }

    private async sendWowzaRequest(
        endpointPath: string,
        method: string,
        body?: Record<string, any>,
    ): Promise<Response> {
        const host = this.configService.get<string>(
            WOWZA_CONFIG_KEYS.HOST,
            WOWZA_DEFAULTS.HOST,
        );
        const restPort = this.configService.get<number>(
            WOWZA_CONFIG_KEYS.REST_PORT,
            WOWZA_DEFAULTS.REST_PORT,
        );
        const username = this.configService.get<string>(
            WOWZA_CONFIG_KEYS.USERNAME,
            WOWZA_DEFAULTS.USERNAME,
        );
        const password = this.configService.get<string>(
            WOWZA_CONFIG_KEYS.PASSWORD,
            WOWZA_DEFAULTS.PASSWORD,
        );

        const url = WOWZA_ENDPOINTS.REST_URL(host, restPort, endpointPath);
        const encodedAuth = Buffer.from(`${username}:${password}`).toString('base64');
        const authHeader = `${WOWZA_HTTP_HEADERS.BASIC_PREFIX}${encodedAuth}`;

        return fetch(url, {
            method,
            headers: {
                [WOWZA_HTTP_HEADERS.ACCEPT]: WOWZA_HTTP_HEADERS.APPLICATION_JSON,
                [WOWZA_HTTP_HEADERS.CONTENT_TYPE]: WOWZA_HTTP_HEADERS.APPLICATION_JSON,
                [WOWZA_HTTP_HEADERS.AUTHORIZATION]: authHeader,
            },
            body: body ? JSON.stringify(body) : undefined,
        });
    }
}