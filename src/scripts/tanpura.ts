export const SA = 415.3047;

export const STRINGS = [
    SA * (2 / 3),
    SA,
    SA,
    SA / 2,
];

const NOTE_DURATION = 0.8;

const DURATIONS = [
    NOTE_DURATION,
    NOTE_DURATION,
    NOTE_DURATION,
    NOTE_DURATION * 3,
];

const CYCLE_DURATION = DURATIONS.reduce(
    (sum, duration) => sum + duration,
    0
);

export class Tanpura {
    private context: AudioContext | null = null;
    private master: GainNode | null = null;
    private filter: BiquadFilterNode | null = null;

    private playing = false;
    private startTime = 0;

    private timer: number | null = null;
    private nextNoteTime = 0;
    private noteIndex = 0;

    async start() {
        if (this.playing) return;

        const context = new AudioContext();
        this.context = context;

        await context.resume();

        const master = context.createGain();
        const filter = context.createBiquadFilter();
        const reverb = context.createConvolver();
        const wet = context.createGain();
        const dry = context.createGain();

        this.master = master;
        this.filter = filter;

        filter.type = "lowpass";
        filter.frequency.value = 1100;
        filter.Q.value = 0.3;

        reverb.buffer = this.createImpulse(context);

        wet.gain.value = 0.55;
        dry.gain.value = 0.65;

        filter.connect(dry);
        filter.connect(reverb);

        dry.connect(master);
        reverb.connect(wet);
        wet.connect(master);

        master.connect(context.destination);

        const now = context.currentTime;

        master.gain.setValueAtTime(0, now);

        master.gain.setTargetAtTime(
            0.22,
            now,
            1.2
        );

        // Layer 1: quiet continuous ambient pad
        STRINGS.forEach((frequency, index) => {
            this.createAmbientVoice(
                context,
                filter,
                frequency,
                index
            );
        });

        this.startTime = now + 0.1;
        this.nextNoteTime = this.startTime;
        this.noteIndex = 0;
        this.playing = true;

        this.scheduleNotes();

        this.timer = window.setInterval(() => {
            this.scheduleNotes();
        }, 50);
    }

    private createAmbientVoice(
        context: AudioContext,
        destination: AudioNode,
        frequency: number,
        index: number
    ) {
        const voice = context.createGain();

        // Quieter background, especially for Ma
        voice.gain.value = index === 0
            ? 0.012
            : 0.025;

        voice.connect(destination);

        const layers = [
            { ratio: 1, volume: 0.7, detune: -3 },
            { ratio: 1, volume: 0.7, detune: 3 },
            { ratio: 2, volume: 0.08, detune: 0 },
        ];

        layers.forEach((layer) => {
            const oscillator =
                context.createOscillator();

            const gain = context.createGain();

            oscillator.type = "sine";

            oscillator.frequency.value =
                frequency * layer.ratio;

            oscillator.detune.value = layer.detune;
            gain.gain.value = layer.volume;

            oscillator.connect(gain);
            gain.connect(voice);

            oscillator.start();
        });

        const lfo = context.createOscillator();
        const modulation = context.createGain();

        lfo.frequency.value = 0.06 + index * 0.02;
        modulation.gain.value = 0.006;

        lfo.connect(modulation);
        modulation.connect(voice.gain);

        lfo.start();
    }

    private scheduleNotes() {
        if (
            !this.context ||
            !this.filter ||
            !this.playing
        ) return;

        const now = this.context.currentTime;

        // Skip missed notes if the browser throttled the timer.
        if (this.nextNoteTime < now) {
            const missedCycles = Math.floor(
                (now - this.nextNoteTime) / CYCLE_DURATION
            );

            this.nextNoteTime +=
                missedCycles * CYCLE_DURATION;

            while (this.nextNoteTime < now) {
                this.nextNoteTime +=
                    DURATIONS[this.noteIndex];

                this.noteIndex =
                    (this.noteIndex + 1) % STRINGS.length;
            }
        }

        while (this.nextNoteTime < now + 0.25) {
            const index = this.noteIndex;
            const duration = DURATIONS[index];

            this.playNote(
                STRINGS[index],
                this.nextNoteTime,
                duration,
                index
            );

            this.nextNoteTime += duration;

            this.noteIndex =
                (index + 1) % STRINGS.length;
        }
    }

    private playNote(
        frequency: number,
        time: number,
        duration: number,
        index: number
    ) {
        if (!this.context || !this.filter) return;

        const context = this.context;

        const strength = [
            0.10, // Ma
            0.17, // Sa
            0.19, // Sa
            0.22, // Lower Sa
        ][index];

        // Layer 2: primary melodic synth
        this.createSynthNote(
            context,
            this.filter,
            frequency,
            time,
            duration,
            strength,
            0
        );

        // Layer 3: soft delayed resonance synth
        this.createSynthNote(
            context,
            this.filter,
            frequency,
            time + 0.18,
            duration,
            strength * 0.35,
            -4
        );
    }

    private createSynthNote(
        context: AudioContext,
        destination: AudioNode,
        frequency: number,
        time: number,
        duration: number,
        volume: number,
        detune: number
    ) {
        const envelope = context.createGain();

        const attack = 0.35;
        const release = 2.4;

        envelope.gain.setValueAtTime(
            0,
            time
        );

        envelope.gain.linearRampToValueAtTime(
            volume,
            time + attack
        );

        envelope.gain.linearRampToValueAtTime(
            volume * 0.55,
            time + duration
        );

        envelope.gain.exponentialRampToValueAtTime(
            0.0001,
            time + duration + release
        );

        envelope.connect(destination);

        const layers = [
            {
                ratio: 1,
                volume: 0.65,
                detune: -2,
            },
            {
                ratio: 1,
                volume: 0.65,
                detune: 2,
            },
            {
                ratio: 2,
                volume: 0.12,
                detune: 0,
            },
            {
                ratio: 3,
                volume: 0.025,
                detune: 0,
            },
        ];

        const endTime =
            time + duration + release + 0.1;

        let remaining = layers.length;

        layers.forEach((layer) => {
            const oscillator =
                context.createOscillator();

            const gain = context.createGain();

            oscillator.type = "sine";

            oscillator.frequency.value =
                frequency * layer.ratio;

            oscillator.detune.value =
                detune + layer.detune;

            gain.gain.value = layer.volume;

            oscillator.connect(gain);
            gain.connect(envelope);

            oscillator.start(time);
            oscillator.stop(endTime);

            oscillator.onended = () => {
                oscillator.disconnect();
                gain.disconnect();

                remaining--;

                if (remaining === 0) {
                    envelope.disconnect();
                }
            };
        });
    }

    private createImpulse(context: AudioContext) {
        const duration = 4.5;

        const length = Math.floor(
            context.sampleRate * duration
        );

        const buffer = context.createBuffer(
            2,
            length,
            context.sampleRate
        );

        for (let channel = 0; channel < 2; channel++) {
            const data = buffer.getChannelData(channel);

            for (let i = 0; i < length; i++) {
                data[i] =
                    (Math.random() * 2 - 1)
                    * Math.pow(1 - i / length, 3);
            }
        }

        return buffer;
    }

    getEnergies(): number[] {
        if (!this.context || !this.playing) {
            return STRINGS.map(() => 0);
        }

        const time = Math.max(
            0,
            this.context.currentTime - this.startTime
        );

        const fade = 1 - Math.exp(-time / 2);

        let offset = 0;

        return STRINGS.map((_, index) => {
            const duration = DURATIONS[index];

            const elapsed =
                ((time - offset) % CYCLE_DURATION
                    + CYCLE_DURATION) % CYCLE_DURATION;

            offset += duration;

            let energy = 0;

            if (elapsed < 0.35) {
                energy = elapsed / 0.35;
            } else if (elapsed < duration) {
                energy = 1 - 0.45 * (
                    (elapsed - 0.35)
                    / (duration - 0.35)
                );
            } else {
                energy = 0.55 * Math.exp(
                    -(elapsed - duration) / 0.9
                );
            }

            return fade * (0.3 + energy * 0.7);
        });
    }

    stop() {
        this.playing = false;

        if (this.timer !== null) {
            window.clearInterval(this.timer);
            this.timer = null;
        }

        const context = this.context;
        const master = this.master;

        if (context && master) {
            const now = context.currentTime;

            if (
                typeof master.gain.cancelAndHoldAtTime
                === "function"
            ) {
                master.gain.cancelAndHoldAtTime(now);
            } else {
                master.gain.cancelScheduledValues(now);

                master.gain.setValueAtTime(
                    master.gain.value,
                    now
                );
            }

            master.gain.setTargetAtTime(
                0,
                now,
                0.25
            );

            window.setTimeout(() => {
                if (context.state !== "closed") {
                    void context.close();
                }
            }, 1800);
        } else if (
            context &&
            context.state !== "closed"
        ) {
            void context.close();
        }

        this.context = null;
        this.master = null;
        this.filter = null;
    }

    isPlaying() {
        return this.playing;
    }
}