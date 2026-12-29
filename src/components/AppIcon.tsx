import React from "react";

type IconProps = { className?: string };
const cache = new Map<string, React.FC<IconProps>>();

/** The phone's own launcher icon for a package, or the given icon in a browser. */
export function appIcon<T extends React.ComponentType<any>>(packageName: string, fallback: T): T {
  if (!window.NativeDevice) return fallback;
  let icon = cache.get(packageName);
  if (!icon) {
    icon = ({ className }: IconProps) => (
      <img
        src={`/device/icon/${packageName}`}
        alt=""
        loading="lazy"
        className={`${className ?? ""} scale-150 object-contain`}
      />
    );
    cache.set(packageName, icon);
  }
  return icon as unknown as T;
}
