import { SA, STRINGS } from "./tanpura";

const CHARACTERS = " .:-=+*#%@";

const FONT_SIZE = 8;
const CELL_WIDTH = 5;
const CELL_HEIGHT = 9;

const SPEED = 0.45;
const SMOOTHING = 0.8;

export class AsciiRenderer {
    private canvas: HTMLCanvasElement;
    private context: CanvasRenderingContext2D;

    private columns = 0;
    private rows = 0;

    private width = 0;
    private height = 0;

    private energies = [0, 0, 0, 0];

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("Canvas is not supported");
        }

        this.context = context;
        this.resize();
    }

    resize() {
        const rect =
            this.canvas.getBoundingClientRect();

        const dpr = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        this.width = rect.width;
        this.height = rect.height;

        this.canvas.width = this.width * dpr;
        this.canvas.height = this.height * dpr;

        this.context.setTransform(
            dpr, 0, 0, dpr, 0, 0
        );

        this.columns = Math.floor(
            this.width / CELL_WIDTH
        );

        this.rows = Math.floor(
            this.height / CELL_HEIGHT
        );
    }

    draw(
        time = 0,
        targetEnergies = [0, 0, 0, 0],
        deltaTime = 0.05
    ) {
        const ctx = this.context;

        const smoothing =
            1 - Math.exp(-deltaTime / SMOOTHING);

        this.energies = this.energies.map(
            (energy, i) =>
                energy
                + (targetEnergies[i] - energy)
                * smoothing
        );

        const resonance =
            this.energies.reduce(
                (sum, energy) => sum + energy,
                0
            ) / STRINGS.length;

        ctx.clearRect(
            0, 0, this.width, this.height
        );

        ctx.font = `${FONT_SIZE}px monospace`;
        ctx.textBaseline = "top";

        const drift = time * SPEED;

        for (let row = 0; row < this.rows; row++) {
            for (
                let col = 0;
                col < this.columns;
                col++
            ) {
                const x = col / this.columns;
                const y = row / this.rows;

                let field = 0;

                STRINGS.forEach((frequency, i) => {
                    const ratio = frequency / SA;

                    const energy =
                        0.45 + this.energies[i] * 0.2;

                    const wave = Math.sin(
                        x * 18 * ratio
                        + y * 7
                        + drift * ratio
                        + i * 1.8
                    );

                    const harmonic = Math.sin(
                        x * 32 * ratio
                        - y * 12
                        + drift * 0.6
                    );

                    field += (
                        wave + harmonic * 0.25
                    ) * energy;
                });

                const center =
                    0.5
                    + Math.sin(
                        x * 6.5 + drift
                    ) * 0.20
                    + Math.sin(
                        x * 13 - drift * 0.7
                    ) * 0.06
                    + Math.cos(
                        x * 3 + drift * 0.4
                    ) * 0.035;

                const spread =
                    0.15
                    + resonance * 0.025
                    + Math.sin(
                        x * 4 - drift
                    ) * 0.025
                    + Math.sin(
                        drift * 0.6
                    ) * 0.015;

                const distance = y - center;

                const verticalEnvelope = Math.exp(
                    -Math.pow(distance / spread, 2)
                );

                const horizontalEnvelope =
                    Math.pow(
                        Math.sin(x * Math.PI),
                        0.8
                    );

                const intensity = Math.min(
                    1,
                    Math.abs(field)
                    * verticalEnvelope
                    * horizontalEnvelope
                    * 0.65
                );

                if (intensity < 0.06) continue;

                const index = Math.min(
                    CHARACTERS.length - 1,
                    Math.floor(
                        intensity
                        * (CHARACTERS.length - 1)
                    )
                );

                const character = CHARACTERS[index];

                ctx.fillStyle =
                    `rgba(0, 0, 0, ${
                        0.12 + intensity * 0.55
                    })`;

                ctx.fillText(
                    character,
                    col * CELL_WIDTH,
                    row * CELL_HEIGHT
                );
            }
        }
    }
}