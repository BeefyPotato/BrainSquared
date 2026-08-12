import Image from 'next/image';

export interface BrandMarkProps {
  size?: number;
  className?: string;
  alt?: string;
}

export default function BrandMark({ size = 38, className = '', alt = '' }: BrandMarkProps) {
  return (
    <span
      className={`brainsquared-mark${className ? ` ${className}` : ''}`}
      style={{ width: size, height: size }}
      data-brainsquared-mark="true"
    >
      <Image
        src="/brainsquared-mark-transparent.png"
        alt={alt}
        fill
        priority
        sizes={`${size}px`}
        style={{ objectFit: 'contain', objectPosition: 'center' }}
      />
    </span>
  );
}
