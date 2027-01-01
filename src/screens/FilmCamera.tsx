// Native camera for one quest day: expo-camera records up to 10 seconds and hands the file to the film screen.
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, SafeAreaView, StyleSheet, View } from 'react-native';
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

export function FilmCamera({ dayLabel, dateLabel, onClose, onClip, onPickGallery }: FilmCameraProps) {
  const { t, fs } = useApp();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const askedRef = useRef(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const recordingRef = useRef(false);
  const cancelledRef = useRef(false);
  const startedAt = useRef(0);

  const granted = !!cameraPermission?.granted && !!micPermission?.granted;
  const canAsk = cameraPermission?.canAskAgain !== false && micPermission?.canAskAgain !== false;

  // Ask once when the camera opens, so the first tap on "record" is not wasted on a permission card.
  useEffect(() => {
    if (askedRef.current || !cameraPermission || !micPermission) return;
    askedRef.current = true;
    if (!cameraPermission.granted) void requestCameraPermission();
    if (!micPermission.granted) void requestMicPermission();
  }, [cameraPermission, micPermission, requestCameraPermission, requestMicPermission]);

  useEffect(
    () => () => {
      cancelledRef.current = true;
      if (recordingRef.current) cameraRef.current?.stopRecording();
    },
    [],
  );

  const askAgain = async () => {
    if (!cameraPermission?.granted) await requestCameraPermission();
    if (!micPermission?.granted) await requestMicPermission();
  };

  const close = () => {
    cancelledRef.current = true;
    if (recordingRef.current) cameraRef.current?.stopRecording();
    onClose();
  };

  const record = async () => {
    if (!cameraRef.current || recordingRef.current || saving) return;
    setFailed(false);
    setSeconds(0);
    startedAt.current = Date.now();
    recordingRef.current = true;
    setRecording(true);
    try {
      const result = await cameraRef.current.recordAsync({ maxDuration: 10, progressUpdateInterval: 0.2 });
      recordingRef.current = false;
      setRecording(false);
      if (cancelledRef.current) return;
      if (!result?.uri) {
        setFailed(true);
        return;
      }
      const durationMs = Math.max(300, Math.min(10_000, Date.now() - startedAt.current));
      setSaving(true);
      await onClip({ uri: result.uri, durationMs });
    } catch {
      recordingRef.current = false;
      setRecording(false);
      if (!cancelledRef.current) setFailed(true);
    } finally {
      if (!cancelledRef.current) setSaving(false);
    }
  };

  const stop = () => {
    if (recordingRef.current) cameraRef.current?.stopRecording();
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {granted ? (
          <CameraView
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            facing={facing}
            mode="video"
            onMountError={() => setFailed(true)}
            onRecordingProgress={(event) => setSeconds(Math.min(10, event.duration))}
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
            {granted && !recording && !saving ? (
              <FilmRoundButton icon="camera-reverse-outline" onPress={() => setFacing((value) => (value === 'back' ? 'front' : 'back'))} label={t.film.cameraFlip} />
            ) : null}
          </View>

          {!granted ? (
            <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14 }}>
              <View style={{ width: fs(56), height: fs(56), borderRadius: fs(28), backgroundColor: filmColors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="videocam-outline" size={fs(26)} color={filmColors.accent} />
              </View>
              <Txt size={22} weight="800" color={filmColors.ink} lead={1.2}>
                {canAsk ? t.film.cameraAllow : t.film.cameraUnavailable}
              </Txt>
              <Txt size={15} weight={500} color={filmColors.soft} lead={1.5}>
                {canAsk ? t.film.cameraNeedsPermission : t.film.cameraDenied}
              </Txt>
              <View style={{ gap: 10, marginTop: 6 }}>
                {canAsk ? (
                  <FilmButton
                    label={t.film.cameraAllow}
                    icon="videocam"
                    onPress={() => {
                      void askAgain();
                    }}
                  />
                ) : (
                  <FilmButton label={t.film.cameraSettings} icon="settings-outline" onPress={() => void Linking.openSettings()} />
                )}
                <FilmButton label={t.film.gallery} icon="images-outline" variant="secondary" onPress={onPickGallery} />
              </View>
            </View>
          ) : (
            <View style={{ flex: 1, justifyContent: 'flex-end', padding: 18, gap: 16 }}>
              <FilmTag dayText={dayLabel} dateText={dateLabel} />
              <Txt size={14} weight={600} color={failed ? filmColors.danger : filmColors.soft} lead={1.4}>
                {failed ? t.film.cameraFailed : t.film.cameraHint}
              </Txt>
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
                  onPress={recording ? stop : () => void record()}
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

