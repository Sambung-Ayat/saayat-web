"use client";

import Image from "next/image";
import React from "react";

export type IconName =
  | "quran"
  | "crown"
  | "fire"
  | "star"
  | "sparkles"
  | "calendar"
  | "calendar-repeat"
  | "check-circle"
  | "chevron-right"
  | "play"
  | "play-circle"
  | "pause"
  | "pause-circle"
  | "translation";

interface SvgIconProps {
  name: IconName | string;
  size?: number;
  width?: number;
  height?: number;
  className?: string;
  alt?: string;
}

export function SvgIcon({
  name,
  size = 24,
  width,
  height,
  className = "",
  alt = "",
}: SvgIconProps) {
  const finalWidth = width || size;
  const finalHeight = height || size;
  const src = `/icons/${name}.svg`;

  return (
    <Image
      src={src}
      alt={alt || `${name} icon`}
      width={finalWidth}
      height={finalHeight}
      className={`inline-block shrink-0 select-none ${className}`}
      unoptimized
    />
  );
}

export default SvgIcon;
