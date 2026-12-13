import 'dart:async';

import 'package:camera/camera.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../models/pulse.dart';

/// Where pulse samples come from. The camera in the app, a fake in tests.
abstract class PulseSource {
  bool get isSupported;

  /// Starts streaming samples; returns an error message instead when the camera cannot be used at all.
  /// A flash that does not turn on is not an error: [torchOn] stays false and she can switch it on with [setTorch].
  Future<String?> start(void Function(PulseSample) onSample);

  Future<void> stop();

  /// Whether the flash is lit as a torch right now.
  bool get torchOn;

  /// Switches the flash on or off; returns whether the phone did it.
  Future<bool> setTorch(bool on);

  /// Holds the camera's brightness steady while the fingertip is in place (automatic exposure would partly cancel
  /// the pulse), and lets it adjust again when the finger moves away.
  Future<void> holdExposure(bool hold);

  /// A small live picture from the camera, so she can see whether the lens is covered; null when there is none.
  Widget? preview();
}

/// The phone's rear camera with the flash on as a torch; each frame is reduced to the average red and green of its centre.
class CameraPulseSource implements PulseSource {
  CameraController? _controller;
  final _clock = Stopwatch();
  bool _torch = false;
  bool _held = false;
  double _lastT = -1;

  @override
  bool get isSupported => !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

  @override
  bool get torchOn => _torch;

  @override
  Future<String?> start(void Function(PulseSample) onSample) async {
    try {
      final cameras = await availableCameras();
      final back = cameras.where((c) => c.lensDirection == CameraLensDirection.back).toList();
      if (back.isEmpty) return 'This phone has no rear camera.';
      final c = CameraController(back.first, ResolutionPreset.low,
          enableAudio: false,
          fps: 30, // steady 30 frames a second where the phone allows it
          imageFormatGroup: defaultTargetPlatform == TargetPlatform.iOS ? ImageFormatGroup.bgra8888 : ImageFormatGroup.yuv420);
      _controller = c;
      await c.initialize();
      await setTorch(true); // if this fails she sees a warning and a flashlight switch, and the camera keeps going
      try {
        await c.setFocusMode(FocusMode.locked); // nothing to focus on under a fingertip; hunting focus adds noise
      } catch (_) {}
      // The clock carries on across restarts (for example after the app was in the background), so the samples of one
      // measurement stay in order and the gap is seen as a gap.
      _clock.start();
      await c.startImageStream((img) {
        final s = _reduce(img);
        if (s == null) return;
        var t = _clock.elapsedMicroseconds / 1e6;
        if (t <= _lastT) t = _lastT + 1e-4;
        _lastT = t;
        onSample(PulseSample(t, s.$1, s.$2));
      });
      return null;
    } on CameraException catch (e) {
      await stop();
      return e.code.contains('Denied') || e.code.contains('denied')
          ? 'Femora needs the camera to read your pulse. Please allow camera access in your phone settings.'
          : 'The camera could not start (${e.code}). Please try again.';
    } catch (_) {
      await stop();
      return 'The camera could not start. Please try again.';
    }
  }

  @override
  Future<bool> setTorch(bool on) async {
    final c = _controller;
    if (c == null || !c.value.isInitialized) return false;
    try {
      await c.setFlashMode(on ? FlashMode.torch : FlashMode.off);
      _torch = on;
      return true;
    } catch (_) {
      _torch = false;
      return false;
    }
  }

  @override
  Future<void> holdExposure(bool hold) async {
    final c = _controller;
    if (c == null || !c.value.isInitialized || hold == _held) return;
    try {
      await c.setExposureMode(hold ? ExposureMode.locked : ExposureMode.auto);
      _held = hold;
    } catch (_) {}
  }

  @override
  Widget? preview() {
    final c = _controller;
    if (c == null || !c.value.isInitialized) return null;
    return CameraPreview(c);
  }

  /// Average red and green over the central half of the frame, sampling every 4th pixel.
  static (double, double)? _reduce(CameraImage img) {
    final w = img.width, h = img.height;
    var r = 0.0, g = 0.0, n = 0;
    if (img.format.group == ImageFormatGroup.yuv420 && img.planes.length >= 3) {
      final y = img.planes[0], u = img.planes[1], v = img.planes[2];
      final uvPixel = u.bytesPerPixel ?? 1;
      for (var row = h ~/ 4; row < 3 * h ~/ 4; row += 4) {
        for (var col = w ~/ 4; col < 3 * w ~/ 4; col += 4) {
          final yIndex = row * y.bytesPerRow + col;
          final uvIndex = (row ~/ 2) * u.bytesPerRow + (col ~/ 2) * uvPixel;
          if (yIndex >= y.bytes.length || uvIndex >= u.bytes.length || uvIndex >= v.bytes.length) continue;
          final yy = y.bytes[yIndex].toDouble();
          final uu = u.bytes[uvIndex] - 128.0, vv = v.bytes[uvIndex] - 128.0;
          r += yy + 1.402 * vv; // not clipped at 255: above it the pulse still shows as a change
          g += yy - 0.344 * uu - 0.714 * vv;
          n++;
        }
      }
    } else if (img.format.group == ImageFormatGroup.bgra8888) {
      final p = img.planes[0];
      for (var row = h ~/ 4; row < 3 * h ~/ 4; row += 4) {
        for (var col = w ~/ 4; col < 3 * w ~/ 4; col += 4) {
          final i = row * p.bytesPerRow + col * 4;
          if (i + 2 >= p.bytes.length) continue;
          g += p.bytes[i + 1];
          r += p.bytes[i + 2];
          n++;
        }
      }
    }
    return n == 0 ? null : (r / n, g / n);
  }

  @override
  Future<void> stop() async {
    final c = _controller;
    _controller = null;
    _clock.stop();
    _torch = false;
    _held = false;
    if (c == null) return;
    try {
      if (c.value.isStreamingImages) await c.stopImageStream();
      await c.setFlashMode(FlashMode.off);
    } catch (_) {}
    await c.dispose();
  }
}
