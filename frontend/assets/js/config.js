(function initConfig(global) {
    const port = global.location.port;
    const protocol = global.location.protocol;
    const hostname = global.location.hostname || 'localhost';

    // When served separately via Live Server / python http.server / Vite, route API calls to Express on port 5050.
    // When served directly by Express (port 5050 or deployed domain), use same-origin relative URLs.
    const separateFrontendPorts = new Set(['3000', '4173', '5173', '5500', '5501', '8000', '8080']);
    const apiBase =
        protocol === 'file:' || separateFrontendPorts.has(port)
            ? `http://${hostname}:5050`
            : '';

    global.CCA_CONFIG = {
        API_BASE_URL: apiBase
    };
})(window);
