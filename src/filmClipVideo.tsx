// Native clip playback inside the film player. One player per clip; the parent switches clips on end.
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';

export function FilmClipVideo({ uri, playing, onEnded }: { uri: string; playing: boolean; onEnded: () => void }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });

  useEffect(() => {
    const end = player.addListener('playToEnd', onEnded);
    // A clip that cannot load must not freeze the film; the player moves on to the next day.
    const broken = player.addListener('statusChange', ({ status }) => {
      if (status === 'error') onEnded();
    });
    return () => {
      end.remove();
      broken.remove();
    };
  }, [player, onEnded]);

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);

  return <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />;
}
