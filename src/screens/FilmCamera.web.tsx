// Web camera for one quest day: getUserMedia shows a live preview and MediaRecorder records up to 10 seconds.
// expo-camera has no video recording on the web, so the browser records the clip directly.
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, SafeAreaView, View } from 'react-native';
import { Txt } from '../components';
import { clipClock } from '../film';
import { useApp } from '../state';
import { filmColors } from '../theme';
import { FilmButton, FilmRoundButton, FilmTag } from './FilmUi';

export type FilmCameraClip = { uri: string; blob?: Blob | null; durationMs: number; mimeType?: string };

export type FilmCameraProps = {
  dayLabel: string;
  dateLabel: string;
  onClose: () => void;
  onClip: (clip: FilmCameraClip) => Promise<void>;
  onPickGallery: () => void;
};

// Chromium records Opus audio in MP4 and rejects an audio codec in the mime type, so name the video codec only.
const CAMERA_MIMES = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

export function FilmCamera({ dayLabel, dateLabel, onClose, onClip, onPickGallery }: FilmCameraProps) {
  const { t, fs } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);
  const cancelledRef = useRef(false);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('unsupported');
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (!alive) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        setPhase('ready');
      } catch {
        if (alive) setPhase('unavailable');
      }
    };
    void start();
    return () => {
      alive = false;
      cancelledRef.current = true;
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
      } catch {
        // Recorder was already stopped.
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (phase !== 'ready' || !video || !stream) return;
    video.srcObject = stream;
    void video.play().catch(() => undefined);
  }, [phase]);

  const stopRecording = () => {
    try {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop();
    } catch {
      // Recorder was already stopped.
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || recording || saving) return;
    chunksRef.current = [];
    let active: MediaRecorder | null = null;
    let mime = '';
    // A browser may report a mime type as supported and still refuse it in the constructor, so try each one.
    for (const candidate of CAMERA_MIMES) {
      if (!MediaRecorder.isTypeSupported(candidate)) continue;
      try {
        active = new MediaRecorder(stream, { mimeType: candidate, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 128_000 });
        mime = candidate;
        break;
      } catch {
        active = null;
      }
    }
    if (!active) {
      try {
        active = new MediaRecorder(stream);
      } catch {
        setFailed(true);
        return;
      }
    }
    const recorder = active;
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      if (timerRef.current) clearInterval(timerRef.current);
      setRecording(false);
      const durationMs = Math.max(300, Math.min(10_000, Date.now() - startedAt.current));
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mime || 'video/webm' });
      if (cancelledRef.current || blob.size === 0) return;
      const uri = URL.createObjectURL(blob);
      setSaving(true);
      void onClip({ uri, blob, durationMs, mimeType: blob.type })
        .catch(() => undefined)
        .finally(() => {
          setSaving(false);
          window.setTimeout(() => URL.revokeObjectURL(uri), 5000);
        });
    };
    startedAt.current = Date.now();
    setFailed(false);
    setSeconds(0);
    try {
      recorder.start(500);
    } catch {
      setFailed(true);
      return;
    }
    recorderRef.current = recorder;
    setRecording(true);
    timerRef.current = setInterval(() => {
      const value = (Date.now() - startedAt.current) / 1000;
      setSeconds(Math.min(10, value));
      if (value >= 10) stopRecording();
    }, 100);
  };

  const close = () => {
    cancelledRef.current = true;
    stopRecording();
    onClose();
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {phase === 'ready' ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', backgroundColor: '#000' }}
          />
        ) : null}
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingTop: 8 }}>
            <FilmRoundButton icon="close" onPress={close} label={t.close} />
            <View style={{ flex: 1, gap: 1 }}>
              <Txt size={11} weight="800" color={filmColors.accent} style={{ letterSpacing: 1.1, textTransform: 'uppercase' }} numberOfLines={1}>
                {t.film.cameraTitle(dayLabel)}
              </Txt>
              <Txt size={15} weight="700" color={filmColors.ink} numberOfLines={1}>
                {dateLabel}
              </Txt>
            </View>
          </View>

          {phase !== 'ready' ? (
            <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
              <View style={{ width: fs(56), height: fs(56), borderRadius: fs(28), backgroundColor: filmColors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={phase === 'loading' ? 'hourglass-outline' : 'videocam-off-outline'} size={fs(26)} color={filmColors.accent} />
              </View>
              <Txt size={22} weight="800" color={filmColors.ink} lead={1.2}>
                {phase === 'loading' ? t.film.cameraAllow : t.film.cameraUnavailable}
              </Txt>
              {phase === 'unavailable' ? (
                <Txt size={15} weight={500} color={filmColors.soft} lead={1.5}>
                  {t.film.cameraDenied}
                </Txt>
              ) : null}
              {phase === 'unavailable' ? <FilmButton label={t.film.gallery} icon="images-outline" variant="secondary" onPress={onPickGallery} /> : null}
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, gap: 16 }}>
              <FilmTag dayText={dayLabel} dateText={dateLabel} />
              <Txt size={14} weight={600} color={failed ? filmColors.danger : filmColors.soft} lead={1.4}>
                {failed ? t.film.cameraFailed : t.film.cameraHint}
              </Txt>
              {failed ? (
                <FilmButton
                  label={t.film.gallery}
                  icon="images-outline"
                  variant="secondary"
                  onPress={() => {
                    cancelledRef.current = true;
                    onPickGallery();
                  }}
                />
              ) : null}
              <View style={{ alignItems: 'center', gap: 10, paddingBottom: 8 }}>
                {recording ? (
                  <>
                    <Txt size={15} weight="800" color={filmColors.ink}>
                      {t.film.cameraRunning(clipClock(seconds * 1000))}
                    </Txt>
                    <View style={{ width: 190, height: 4, borderRadius: 2, backgroundColor: 'rgba(244, 244, 242, 0.25)' }}>
                      <View style={{ width: `${Math.min(100, (seconds / 10) * 100)}%`, height: 4, borderRadius: 2, backgroundColor: filmColors.accent }} />
                    </View>
                  </>
                ) : null}
                <Pressable
                  onPress={recording ? stopRecording : startRecording}
                  disabled={saving}
                  accessibilityRole="button"
                  accessibilityLabel={recording ? t.film.cameraStop : t.film.cameraStart}
                  accessibilityState={{ disabled: saving }}
                  style={({ pressed }) => ({ opacity: saving ? 0.5 : pressed ? 0.8 : 1 })}
                >
                  <View style={{ width: 82, height: 82, borderRadius: 41, borderWidth: 4, borderColor: filmColors.ink, alignItems: 'center', justifyContent: 'center' }}>
                    {recording ? (
                      <View style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: filmColors.accent }} />
                    ) : (
                      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: filmColors.accent }} />
                    )}
                  </View>
                </Pressable>
                {saving ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator color={filmColors.accent} />
                    <Txt size={14} weight={600} color={filmColors.soft}>
                      {t.film.cameraSaving}
                    </Txt>
                  </View>
                ) : null}
              </View>
            </View>
          )}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
