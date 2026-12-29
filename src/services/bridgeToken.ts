// The APK hands this to the first caller only, so embedded previews can never obtain it.
export const bridgeToken: string =
  (typeof window !== "undefined" && window.NativeLauncher?.claimToken?.()) || "";
