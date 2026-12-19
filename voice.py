"""Generate a local Japanese narration with the bundled Mei voice."""
import sys
import wave
import numpy as np
import pyopenjtalk

samples, rate = pyopenjtalk.tts(sys.argv[1])
samples = samples * (26000 / max(1, np.abs(samples).max()))
with wave.open(sys.argv[2], "wb") as audio:
    audio.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
    audio.writeframes(samples.astype('<i2').tobytes())
