'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useCinematic } from './CinematicProvider';

type AudioCtor = typeof AudioContext;

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  stop: () => void;
  tick: () => void;
}

/**
 * Optional ambient audio. Off by default (browsers block autoplay anyway).
 * - With `src`: loops your own track.
 * - Without `src`: a lightweight WebAudio drone + rain bed that follows the storm,
 *   plus a soft slow pulse that drives `world.beat` (sun glow pulses with it).
 */
export default function AmbientAudio({ src }: { src?: string }) {
  const { world } = useCinematic();
  const [on, setOn] = useState(false);
  const engine = useRef<Engine | null>(null);
  const el = useRef<HTMLAudioElement | null>(null);

  const startSynth = useCallback((): boolean => {
    const Ctor: AudioCtor | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
    if (!Ctor) return false;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 2);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    lp.Q.value = 0.6;
    lp.connect(master);

    const nodes: AudioScheduledSourceNode[] = [];
    [55, 82.41, 110, 164.81, 220.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'triangle' : 'sine';
      o.frequency.value = freq;
      o.detune.value = (i - 2) * 6;
      const g = ctx.createGain();
      g.gain.value = 0.1 / (1 + i * 0.4);
      o.connect(g);
      g.connect(lp);
      o.start();
      nodes.push(o);
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start();
    nodes.push(lfo);

    // rain bed
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 0.6;
    const rain = ctx.createGain();
    rain.gain.value = 0;
    noise.connect(bp);
    bp.connect(rain);
    rain.connect(master);
    noise.start();
    nodes.push(noise);

    let nextBeat = ctx.currentTime + 1.5;
    let lastRain = 0;
    const kick = (t: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(60, t);
      o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.55);
    };

    const tick = () => {
      if (ctx.currentTime >= nextBeat) {
        kick(ctx.currentTime);
        world.beat = 1;
        nextBeat += 2.2;
      }
      const target = world.frame.rain * 0.14;
      if (Math.abs(target - lastRain) > 0.005) {
        rain.gain.setTargetAtTime(target, ctx.currentTime, 0.4);
        lastRain = target;
      }
    };
    gsap.ticker.add(tick);

    let closed = false;
    const stop = () => {
      if (closed) return;
      closed = true;
      gsap.ticker.remove(tick);
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      setTimeout(() => {
        nodes.forEach((n) => {
          try { n.stop(); } catch { /* already stopped */ }
        });
        ctx.close().catch(() => undefined);
      }, 700);
    };
    engine.current = { ctx, master, stop, tick };
    return true;
  }, [world]);

  const toggle = useCallback(async () => {
    if (on) {
      engine.current?.stop();
      engine.current = null;
      el.current?.pause();
      world.beat = 0;
      setOn(false);
      return;
    }
    if (src) {
      try {
        const a = el.current ?? new Audio(src);
        a.loop = true;
        a.volume = 0.5;
        el.current = a;
        await a.play();
        setOn(true);
      } catch {
        setOn(false);
      }
      return;
    }
    setOn(startSynth());
  }, [on, src, startSynth, world]);

  useEffect(
    () => () => {
      engine.current?.stop();
      el.current?.pause();
    },
    [],
  );

  return (
    <button
      type="button"
      className={`cin-audio${on ? ' is-on' : ''}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? 'Mute ambient audio' : 'Play ambient audio'}
    >
      <span className="cin-audio-bars" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      <span className="cin-audio-label">{on ? 'Sound on' : 'Sound off'}</span>
    </button>
  );
}
