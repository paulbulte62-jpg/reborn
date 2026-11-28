// Mode de stockage :
//  - 'server' (version PC) : données dans le serveur local server.py (SQLite)
//  - 'local'  (version iPhone) : données sur l'appareil (IndexedDB), sans serveur
// La version iPhone est générée par tools/build_mobile.py, qui fixe REBORN_CONFIG.
export const MODE = (typeof window !== 'undefined' && window.REBORN_CONFIG && window.REBORN_CONFIG.mode) || 'server';
export const IS_LOCAL = MODE === 'local';
export const APP_VERSION = '1.1.0';
