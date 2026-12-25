/**
 * Vision AI STD's address, built from the host this page was opened on, so localhost stays
 * localhost and 127.0.0.1 stays 127.0.0.1. Its port is fixed here: change it together with
 * APP_PORT in .env.
 */
const VISION_PORT = 5480;

export const VISION_URL = `${window.location.protocol}//${window.location.hostname}:${VISION_PORT}`;
