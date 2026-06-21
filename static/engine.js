/**
 * Music Engine - Tone.js based multi-instrument playback
 */
class MusicEngine {
    constructor() {
        this.instruments = {};
        this.parts = {};
        this.isPlaying = false;
        this.tempo = 120;
        this.volumes = {
            melody: 0.8,
            bass: 0.7,
            chords: 0.6,
            drums: 0.65,
        };
        this.muted = {
            melody: false,
            bass: false,
            chords: false,
            drums: false,
        };
    }

    async init() {
        await Tone.start();
        this.createInstruments();
    }

    createInstruments() {
        // Melody instruments
        this.instruments.piano = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "triangle" },
            envelope: { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.8 },
        }).toDestination();

        this.instruments.guitar = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.01, decay: 0.2, sustain: 0.2, release: 0.5 },
            volume: -6,
        }).toDestination();

        this.instruments.violin = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.1, decay: 0.3, sustain: 0.7, release: 0.3 },
            volume: -8,
        }).toDestination();

        this.instruments.flute = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "sine" },
            envelope: { attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.4 },
            volume: -4,
        }).toDestination();

        this.instruments.synth = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "square" },
            envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.6 },
            volume: -8,
        }).toDestination();

        // Bass instruments
        this.instruments.bass = new Tone.MonoSynth({
            oscillator: { type: "sawtooth" },
            envelope: { attack: 0.02, decay: 0.2, sustain: 0.4, release: 0.3 },
            filterEnvelope: { attack: 0.02, decay: 0.1, sustain: 0.5, release: 0.3, baseFrequency: 200, octaves: 2 },
            volume: -4,
        }).toDestination();

        this.instruments["upright-bass"] = new Tone.MonoSynth({
            oscillator: { type: "triangle" },
            envelope: { attack: 0.05, decay: 0.3, sustain: 0.3, release: 0.5 },
            volume: -2,
        }).toDestination();

        this.instruments["synth-bass"] = new Tone.MonoSynth({
            oscillator: { type: "square" },
            envelope: { attack: 0.01, decay: 0.1, sustain: 0.6, release: 0.2 },
            filterEnvelope: { attack: 0.01, decay: 0.1, sustain: 0.3, release: 0.2, baseFrequency: 150, octaves: 3 },
            volume: -6,
        }).toDestination();

        // Chord instruments
        this.instruments["electric-piano"] = new Tone.PolySynth(Tone.FMSynth, {
            harmonicity: 3,
            modulationIndex: 1,
            envelope: { attack: 0.01, decay: 0.4, sustain: 0.3, release: 0.6 },
            volume: -8,
        }).toDestination();

        this.instruments.organ = new Tone.PolySynth(Tone.Synth, {
            oscillator: { type: "sine" },
            envelope: { attack: 0.05, decay: 0.1, sustain: 0.9, release: 0.1 },
            volume: -10,
        }).toDestination();

        // Drums
        this.instruments.kick = new Tone.MembraneSynth({
            pitchDecay: 0.05,
            octaves: 6,
            envelope: { attack: 0.001, decay: 0.2, sustain: 0, release: 0.2 },
            volume: -4,
        }).toDestination();

        this.instruments.snare = new Tone.NoiseSynth({
            noise: { type: "white" },
            envelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.1 },
            volume: -8,
        }).toDestination();

        this.instruments.hihat = new Tone.MetalSynth({
            frequency: 400,
            envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
            harmonicity: 5.1,
            modulationIndex: 32,
            resonance: 4000,
            octaves: 1.5,
            volume: -16,
        }).toDestination();

        this.instruments.crash = new Tone.MetalSynth({
            frequency: 300,
            envelope: { attack: 0.001, decay: 0.8, release: 0.3 },
            harmonicity: 5.1,
            modulationIndex: 40,
            resonance: 3000,
            octaves: 1.5,
            volume: -14,
        }).toDestination();

        this.instruments.ride = new Tone.MetalSynth({
            frequency: 350,
            envelope: { attack: 0.001, decay: 0.4, release: 0.2 },
            harmonicity: 5.1,
            modulationIndex: 28,
            resonance: 3500,
            octaves: 1.5,
            volume: -18,
        }).toDestination();
    }

    durationToSeconds(duration, tempo) {
        const beatDuration = 60 / tempo;
        const map = {
            whole: beatDuration * 4,
            half: beatDuration * 2,
            quarter: beatDuration,
            eighth: beatDuration / 2,
            sixteenth: beatDuration / 4,
        };
        return map[duration] || beatDuration;
    }

    durationToNotation(duration) {
        const map = {
            whole: "1n",
            half: "2n",
            quarter: "4n",
            eighth: "8n",
            sixteenth: "16n",
        };
        return map[duration] || "4n";
    }

    scheduleMelody(notes, instrumentName) {
        if (this.parts.melody) {
            this.parts.melody.dispose();
        }

        const instrument = this.instruments[instrumentName] || this.instruments.piano;
        const events = notes
            .filter((n) => n.pitch !== "rest")
            .map((note) => ({
                time: `0:0:${note.startBeat * (4 / Tone.Transport.timeSignature)}`,
                pitch: note.pitch,
                duration: this.durationToNotation(note.duration),
            }));

        // Use Tone.Transport scheduling directly
        const beatDuration = 60 / this.tempo;
        this.parts.melody = [];
        events.forEach((event) => {
            const timeInSeconds = notes.find(n => n.pitch === event.pitch && `0:0:${n.startBeat * (4 / Tone.Transport.timeSignature)}` === event.time)?.startBeat * beatDuration || 0;
            const id = Tone.Transport.schedule((time) => {
                if (!this.muted.melody) {
                    instrument.volume.value = Tone.gainToDb(this.volumes.melody);
                    instrument.triggerAttackRelease(event.pitch, event.duration, time);
                }
            }, timeInSeconds);
            this.parts.melody.push(id);
        });
    }

    scheduleBass(bassNotes, instrumentName) {
        if (this.parts.bass && Array.isArray(this.parts.bass)) {
            this.parts.bass.forEach((id) => Tone.Transport.clear(id));
        }

        const instrument = this.instruments[instrumentName] || this.instruments.bass;
        const beatDuration = 60 / this.tempo;
        this.parts.bass = [];

        bassNotes.forEach((note) => {
            if (note.pitch === "rest") return;
            const timeInSeconds = note.startBeat * beatDuration;
            const id = Tone.Transport.schedule((time) => {
                if (!this.muted.bass) {
                    instrument.volume.value = Tone.gainToDb(this.volumes.bass);
                    instrument.triggerAttackRelease(note.pitch, this.durationToNotation(note.duration), time);
                }
            }, timeInSeconds);
            this.parts.bass.push(id);
        });
    }

    scheduleChords(chordNotes, instrumentName) {
        if (this.parts.chords && Array.isArray(this.parts.chords)) {
            this.parts.chords.forEach((id) => Tone.Transport.clear(id));
        }

        const instrument = this.instruments[instrumentName] || this.instruments.piano;
        const beatDuration = 60 / this.tempo;
        this.parts.chords = [];

        chordNotes.forEach((chord) => {
            const timeInSeconds = chord.startBeat * beatDuration;
            const id = Tone.Transport.schedule((time) => {
                if (!this.muted.chords) {
                    instrument.volume.value = Tone.gainToDb(this.volumes.chords);
                    instrument.triggerAttackRelease(chord.pitches, this.durationToNotation(chord.duration), time);
                }
            }, timeInSeconds);
            this.parts.chords.push(id);
        });
    }

    scheduleDrums(drumNotes) {
        if (this.parts.drums && Array.isArray(this.parts.drums)) {
            this.parts.drums.forEach((id) => Tone.Transport.clear(id));
        }

        const beatDuration = 60 / this.tempo;
        this.parts.drums = [];

        drumNotes.forEach((hit) => {
            const timeInSeconds = hit.startBeat * beatDuration;
            const instrument = this.instruments[hit.type];
            if (!instrument) return;

            const id = Tone.Transport.schedule((time) => {
                if (!this.muted.drums) {
                    instrument.volume.value = Tone.gainToDb(this.volumes.drums);
                    if (hit.type === "snare") {
                        instrument.triggerAttackRelease("4n", time);
                    } else if (hit.type === "kick") {
                        instrument.triggerAttackRelease("C1", "8n", time);
                    } else {
                        instrument.triggerAttackRelease("16n", time);
                    }
                }
            }, timeInSeconds);
            this.parts.drums.push(id);
        });
    }

    play(musicData, options = {}) {
        this.stop();

        const {
            melodyInstrument = "piano",
            bassInstrument = "bass",
            chordsInstrument = "piano",
            mode = "original",
            arrangement = null,
        } = options;

        this.tempo = musicData.tempo || 120;
        Tone.Transport.bpm.value = this.tempo;

        if (musicData.timeSignature) {
            Tone.Transport.timeSignature = musicData.timeSignature.beats;
        }

        // Schedule melody
        const melodyNotes = musicData.notes || [];
        this.scheduleMelodyDirect(melodyNotes, melodyInstrument);

        // Schedule band parts if in band mode
        if (mode === "band" && arrangement) {
            if (arrangement.bass) {
                this.scheduleBass(arrangement.bass, bassInstrument);
            }
            if (arrangement.chords) {
                this.scheduleChords(arrangement.chords, chordsInstrument);
            }
            if (arrangement.drums) {
                this.scheduleDrums(arrangement.drums);
            }
        }

        // Calculate total duration
        const lastNote = melodyNotes[melodyNotes.length - 1];
        if (lastNote) {
            const beatDuration = 60 / this.tempo;
            const totalTime = (lastNote.startBeat + 4) * beatDuration;
            Tone.Transport.schedule(() => {
                this.stop();
            }, totalTime);
        }

        Tone.Transport.start();
        this.isPlaying = true;
    }

    scheduleMelodyDirect(notes, instrumentName) {
        if (this.parts.melody && Array.isArray(this.parts.melody)) {
            this.parts.melody.forEach((id) => Tone.Transport.clear(id));
        }

        const instrument = this.instruments[instrumentName] || this.instruments.piano;
        const beatDuration = 60 / this.tempo;
        this.parts.melody = [];

        notes.forEach((note) => {
            if (note.pitch === "rest") return;
            const timeInSeconds = note.startBeat * beatDuration;
            const id = Tone.Transport.schedule((time) => {
                if (!this.muted.melody) {
                    instrument.volume.value = Tone.gainToDb(this.volumes.melody);
                    instrument.triggerAttackRelease(note.pitch, this.durationToNotation(note.duration), time);
                }
            }, timeInSeconds);
            this.parts.melody.push(id);
        });
    }

    stop() {
        Tone.Transport.stop();
        Tone.Transport.cancel();
        this.parts = {};
        this.isPlaying = false;
    }

    setVolume(track, value) {
        this.volumes[track] = value / 100;
    }

    setMute(track, muted) {
        this.muted[track] = muted;
    }

    setTempo(bpm) {
        this.tempo = bpm;
        Tone.Transport.bpm.value = bpm;
    }
}

window.MusicEngine = MusicEngine;
