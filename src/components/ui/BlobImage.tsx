import { useEffect, useState } from 'react';

export function useBlobUrl(blob?: Blob): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [blob]);

  return url;
}

interface BlobImageProps {
  blob?: Blob;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}

export function BlobImage({ blob, alt, className, style }: BlobImageProps) {
  const url = useBlobUrl(blob);
  if (!url) return null;
  return <img src={url} alt={alt} className={className} style={style} />;
}
