"use client";

import React, { useEffect, useState } from "react";
import { fetchProtectedImageBlobUrl } from "@/lib/api";

interface Props {
  src: string;
  alt: string;
  className?: string;
}

export default function ProtectedImage({ src, alt, className = "" }: Props) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    fetchProtectedImageBlobUrl(src)
      .then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setBlobUrl(url);
      })
      .catch(() => {});

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (!blobUrl) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-200 text-[10px] text-slate-400 dark:bg-slate-800 ${className}`}
      >
        Loading...
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img src={blobUrl} alt={alt} className={className} />
  );
}
