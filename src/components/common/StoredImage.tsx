import React from "react";
import { useImage } from "../../services/blobStore";

export const StoredImage: React.FC<{ id: string; className?: string }> = ({ id, className }) => {
  const url = useImage(id);
  return url ? <img src={url} alt="" loading="lazy" className={className} /> : null;
};
