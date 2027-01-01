// Web clip playback inside the film player. One video element per clip; the parent switches on end.
import React, { useEffect, useRef } from 'react';

export function FilmClipVideo({ uri, playing, onEnded }: { uri: string; playing: boolean; onEnded: () => void }) {
  const ref = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (playing) {
      void video.play().catch(() => {
        // Browsers that block sound without a fresh tap still play the clip muted.
        if (video.paused) {
          video.muted = true;
          void video.play().catch(() => undefined);
        }
      });
    } else video.pause();
  }, [playing]);

  return (
    <video
      ref={ref}
      src={uri}
      playsInline
      autoPlay={playing}
      onEnded={onEnded}
      onError={onEnded}
      style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000', display: 'block' }}
    />
  );
}
