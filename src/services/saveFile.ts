// Android WebView ignores blob downloads, so the APK saves files through the native bridge.
export function saveFile(url: string, fileName: string): void {
  const native = window.NativeLauncher;
  if (native?.saveFile) {
    void fetch(url)
      .then((res) => res.blob())
      .then((blob) => {
        const reader = new FileReader();
        reader.onload = () => {
          const base64 = String(reader.result).split(",")[1] ?? "";
          native.saveFile?.(base64, fileName, blob.type || "application/octet-stream");
        };
        reader.readAsDataURL(blob);
      });
    return;
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
