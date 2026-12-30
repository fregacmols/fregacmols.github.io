# Rotator satellite planner (v0.1.1)

A standalone static, offline-capable pass planner for evilroot.net/Rotator/. No account, backend, API token or installation is required. Open over HTTPS once while connected; wait until the footer reports "Offline app ready". In a supported mobile browser, install to the home screen (on iOS use Share > Add to Home Screen). Offline storage may be evicted by the browser, so export essential data before leaving.

## Field workflow
1. Select satellites (defaults: METEOR-M N2-3/N2-4, Metop-B/C; prior saved selections are preserved). Add by NORAD number or from the presets.
2. Update once online. CelesTrak supplies exact TLEs for five-digit catalog numbers and OMM JSON for newer numbers. Existing records survive update failures. There is no automatic polling; repeat requests are throttled. Follow https://celestrak.org/usage-policy.php.
3. Save GPS or manual observer coordinates. Calculate 1, 3 or 7 days of passes, filtering by maximum elevation. Times are local to your device; elevation is relative to a mathematical horizon, not terrain or radio visibility.
4. Export the field package before joining the isolated Pi AP. The Pi-side receiver is not part of this release. A plain TLE export is provided for existing TLE-only tools, and intentionally excludes OMM-only objects.
5. Import a saved field package, raw TLE or a CelesTrak OMM JSON array if necessary.

The SGP4 engine is satellite.js 6.0.2, loaded from a pinned jsDelivr URL and cached with the application shell. The app stores data locally, and GPS coordinates are not submitted to CelesTrak. No network transfer to the Pi occurs until a separate local transfer interface is implemented.

## Field package schema v1
- schema: "evilroot.rotator.field"
- version: 1
- exportedAt: ISO 8601 UTC timestamp from the mobile device (not a clock-sync protocol)
- observer: null, or {lat, lon, alt} in decimal degrees and meters above mean sea level (GPS altitude may instead be ellipsoidal, depending on the device).
- satellites: array of {id, name, format, epoch, fetchedAt, ...}. id is a decimal catalog number encoded as a string. epoch is UTC ISO 8601. fetchedAt is the milliseconds-since-Unix-epoch download time or null for imported data. For format "tle", line1 and line2 are the original unmodified TLE lines. For format "omm", omm is the original CelesTrak object.

The receiver should validate the schema, coordinates, IDs, epoch, and orbital records before use. Do not set the Pi time from exportedAt; use the phone's current time during the live local pairing session.

## Testing
Run node orbit.test.cjs for dependency-free unit tests of element parsing and pass-window search. Before field use, compare predictions against the existing rotator planner, verify live CelesTrak updates on the intended phone, test airplane mode and data transfer.

## Preset RF information
Nominal frequency and reception mode are displayed in the catalog, not an assertion that a transmitter is active. Meteor: 1700 MHz HRPT. Metop: 1701.3 MHz prime, 1707 MHz backup AHRPT (approximately 4.5 MHz occupied bandwidth; partial-band RTL-SDR reception may be challenging). NOAA-20/21: 7812 MHz X-band HRD, outside the L-band hardware capability. GOES-R series: 1694.1 MHz HRIT/EMWIN nominal. Sources: EUMETSAT TD18 Metop direct-readout technical description, NOAA OSPO JPSS HRD and GOES HRIT documentation, USRadioguy Meteor status. Amateur presets require a separate VHF/UHF RF setup and activity checks.
