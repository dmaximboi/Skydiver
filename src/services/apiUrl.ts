// Inside the APK there is no local server, so API calls go to the deployed site.
const APK_HOST = "appassets.androidplatform.net";
const DEPLOYED_ORIGIN = "https://skydiver-five.vercel.app";

export function apiUrl(path: string): string {
  return window.location.hostname === APK_HOST ? `${DEPLOYED_ORIGIN}${path}` : path;
}
