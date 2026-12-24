"""Compute a smoothed [opening, width] track from mono 24 kHz signed PCM."""
import json
import sys
import numpy as np


def ease(x):
    x = np.clip(x, 0, 1)
    return x*x*(3-2*x)


def track(pcm):
    # 30 fps, four measurements per frame. Limit FFT memory for long clips.
    samples = np.pad(pcm.astype(float)/32768, (300, 1600))
    windows = np.lib.stride_tricks.sliding_window_view(samples, 1600)[::200][:len(pcm)//200]
    bands = []
    for start in range(0, len(windows), 512):
        spec = np.abs(np.fft.rfft(windows[start:start+512]*np.hanning(1600)))**2

        def power(lo, hi):
            return 10*np.log10(1e-10+spec[:, lo//15:hi//15].sum(1))

        loud = power(310, 3300)
        bands.append([loud, power(520, 1120)-power(130, 510),
                      power(1750, 3500)-power(650, 1650), power(4000, 9800)])
    loud, low, high, noise = np.concatenate(bands, axis=1)
    ref = max(-12, np.percentile(loud, 93))
    voiced = ease((loud-ref+35)/26)
    vowel = ease((low+17)/23)
    spread = ease((high+16)/23)
    hiss = ease((noise-loud+5)/18)
    opening = voiced*(.17+.79*vowel)*(1-.65*hiss)+.09*hiss*ease((noise+15)/30)
    width = voiced*(.21*spread-.16+.065*vowel)

    def smooth(values, sigma):
        kernel = np.exp(-.5*(np.arange(-15, 16)/sigma)**2)
        return np.convolve(np.pad(values, 15), kernel/kernel.sum(), 'valid')[::4]

    return np.column_stack((smooth(opening, 3), smooth(width, 3.7)))


if __name__ == '__main__':
    pcm = np.frombuffer(sys.stdin.buffer.read(), dtype='<i2')
    if not len(pcm) or len(pcm) % 800:
        raise ValueError('Expected whole 30 fps frames of 24 kHz mono PCM')
    json.dump(track(pcm).round(5).tolist(), sys.stdout)
