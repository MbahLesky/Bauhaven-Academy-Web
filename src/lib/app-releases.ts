/**
 * Single source of truth for published Android APK metadata shown across the
 * top navigation bar, profile screen, and login screen.
 */
export const APP_RELEASES = {
  hub: {
    name: "Bauhaven Hub",
    version: "1.1.3",
    build: 6,
    updatedAt: "November 30, 2026",
    href: "/downloads/bauhaven-hub.apk",
    filename: "bauhaven-hub.apk",
  },
} as const;
