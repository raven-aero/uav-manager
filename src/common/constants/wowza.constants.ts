export const WOWZA_CONFIG_KEYS = {
    HOST: 'WOWZA_HOST',
    // host the browser uses for HLS - differs from HOST when uav-manager runs in Docker
    PLAYBACK_HOST: 'WOWZA_PLAYBACK_HOST',
    REST_PORT: 'WOWZA_REST_PORT',
    STREAMING_PORT: 'WOWZA_STREAMING_PORT',
    USERNAME: 'WOWZA_USERNAME',
    PASSWORD: 'WOWZA_PASSWORD',
    RECORDING_MINUTES: 'RECORDING_MINUTES',
} as const;

export const WOWZA_DEFAULTS = {
    SERVER_NAME: '_defaultServer_',
    VHOST_NAME: '_defaultVHost_',
    APP_NAME: 'live',
    APP_INSTANCE: '_definst_',
    MEDIA_CASTER_TYPE: 'rtp',
    HOST: 'localhost',
    REST_PORT: 8087,
    STREAMING_PORT: 1936,
    USERNAME: 'admin',
    PASSWORD: 'admin123',
    RECORDING_MINUTES: 30,
} as const;

export const WOWZA_HTTP_METHODS = {
    GET: 'GET',
    POST: 'POST',
    PUT: 'PUT',
    DELETE: 'DELETE',
} as const;

export const WOWZA_HTTP_HEADERS = {
    ACCEPT: 'Accept',
    CONTENT_TYPE: 'Content-Type',
    AUTHORIZATION: 'Authorization',
    APPLICATION_JSON: 'application/json',
    BASIC_PREFIX: 'Basic ',
} as const;

export const WOWZA_STREAM_EXTENSIONS = {
    STREAM_SUFFIX: '.stream',
    ACTIVE_STREAM_SUFFIX: '.stream.stream',
    HLS_PLAYLIST_FILE: 'playlist.m3u8',
} as const;

export const MILLISECONDS_IN_MINUTE = 60 * 1000;

// Wowza rejects a shorter body with 400, so every field is sent
export const WOWZA_RECORDER_SETTINGS = {
    instanceName: WOWZA_DEFAULTS.APP_INSTANCE,
    recorderState: 'Waiting for stream',
    defaultRecorder: false,
    segmentationType: 'SegmentByDuration',
    segmentSize: 0,
    segmentSchedule: '',
    outputPath: '',
    baseFile: '',
    fileFormat: 'MP4',
    fileVersionDelegateName: 'com.wowza.wms.livestreamrecord.manager.StreamRecorderFileVersionDelegate',
    fileTemplate: '${BaseFileName}_${RecordingStartTime}_${SegmentNumber}',
    option: 'Version existing file',
    recordData: true,
    startOnKeyFrame: true,
    splitOnTcDiscontinuity: false,
    moveFirstVideoFrameToZero: true,
    currentSize: 0,
    currentDuration: 0,
    recordingStartTime: '',
} as const;

export const WOWZA_QUERY_PARAMS = {
    CONNECT_APP_NAME: 'connectAppName',
    APP_INSTANCE: 'appInstance',
    MEDIA_CASTER_TYPE: 'mediaCasterType',
} as const;

export const WOWZA_LOG_MESSAGES = {
    STARTING_STREAM: (streamName: string, sourceUrl: string) =>
        `Starting stream '${streamName}' from source: ${sourceUrl}`,

    STREAM_LIVE: (streamName: string, playbackUrl: string) =>
        `Stream '${streamName}' is live at: ${playbackUrl}`,

    STOPPING_STREAM: (streamName: string) =>
        `Stopping incoming stream '${streamName}'`,

    RECORDING_STARTED: (streamName: string) =>
        `Recording of stream '${streamName}' started`,

    RECORDING_FAILED: (streamName: string, error: string) =>
        `Stream '${streamName}' is live but not recorded: ${error}`,

    WARN_CREATE_FAILED: (streamName: string, error: string) =>
        `Could not create stream file '${streamName}': ${error}`,

    WARN_DISCONNECT_FAILED: (streamName: string, error: string) =>
        `Failed to disconnect stream '${streamName}': ${error}`,

    WARN_DELETE_FAILED: (streamFileName: string, error: string) =>
        `Failed to delete stream file '${streamFileName}': ${error}`,
} as const;

export const WOWZA_ERROR_MESSAGES = {
    CONNECT_FAILED: (streamFileName: string, error: string) =>
        `Failed to connect stream '${streamFileName}': ${error}`,
} as const;

export const WOWZA_ENDPOINTS = {
    /**
     * Base collection endpoint for Stream Files.
     * POST: Create file | GET: List files
     */
    STREAM_FILES: (appName: string = WOWZA_DEFAULTS.APP_NAME) =>
        `/v2/servers/${WOWZA_DEFAULTS.SERVER_NAME}/vhosts/${WOWZA_DEFAULTS.VHOST_NAME}/applications/${appName}/streamfiles`,

    /**
     * Specific Stream File endpoint.
     * GET: Details | DELETE: Remove configuration
     */
    STREAM_FILE_BY_NAME: (
        streamFileName: string,
        appName: string = WOWZA_DEFAULTS.APP_NAME,
    ) =>
        `/v2/servers/${WOWZA_DEFAULTS.SERVER_NAME}/vhosts/${WOWZA_DEFAULTS.VHOST_NAME}/applications/${appName}/streamfiles/${streamFileName}`,

    /**
     * Connect action: Ingests the RTSP source into incoming streams.
     */
    CONNECT_STREAM: (
        streamFileName: string,
        appName: string = WOWZA_DEFAULTS.APP_NAME,
        appInstance: string = WOWZA_DEFAULTS.APP_INSTANCE,
        mediaCasterType: string = WOWZA_DEFAULTS.MEDIA_CASTER_TYPE,
    ) =>
        `/v2/servers/${WOWZA_DEFAULTS.SERVER_NAME}/vhosts/${WOWZA_DEFAULTS.VHOST_NAME}/applications/${appName}/streamfiles/${streamFileName}/actions/connect?${WOWZA_QUERY_PARAMS.CONNECT_APP_NAME}=${appName}&${WOWZA_QUERY_PARAMS.APP_INSTANCE}=${appInstance}&${WOWZA_QUERY_PARAMS.MEDIA_CASTER_TYPE}=${mediaCasterType}`,

    /**
     * Disconnect action: Kills the active incoming stream.
     */
    DISCONNECT_STREAM: (
        activeStreamName: string,
        appName: string = WOWZA_DEFAULTS.APP_NAME,
        appInstance: string = WOWZA_DEFAULTS.APP_INSTANCE,
    ) =>
        `/v2/servers/${WOWZA_DEFAULTS.SERVER_NAME}/vhosts/${WOWZA_DEFAULTS.VHOST_NAME}/applications/${appName}/instances/${appInstance}/incomingstreams/${activeStreamName}/actions/disconnectStream`,

    /**
     * Recorder of one incoming stream.
     * POST: Start recording
     */
    STREAM_RECORDER: (
        activeStreamName: string,
        appName: string = WOWZA_DEFAULTS.APP_NAME,
        appInstance: string = WOWZA_DEFAULTS.APP_INSTANCE,
    ) =>
        `/v2/servers/${WOWZA_DEFAULTS.SERVER_NAME}/vhosts/${WOWZA_DEFAULTS.VHOST_NAME}/applications/${appName}/instances/${appInstance}/streamrecorders/${activeStreamName}`,

    /**
     * Generates client-facing HLS playlist URL.
     */
    PLAYBACK_HLS_URL: (
        host: string,
        port: number,
        streamName: string,
        appName: string = WOWZA_DEFAULTS.APP_NAME,
    ) =>
        `http://${host}:${port}/${appName}/${streamName}/${WOWZA_STREAM_EXTENSIONS.HLS_PLAYLIST_FILE}`,

    /**
     * Generates the Wowza REST API URL.
     */
    REST_URL: (
        host: string,
        port: number,
        endpointPath: string,
    ) =>
        `http://${host}:${port}${endpointPath}`,
} as const;