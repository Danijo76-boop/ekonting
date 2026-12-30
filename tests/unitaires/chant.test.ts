import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { boucler, source } from "../../public/js/chant.js";

describe("voix chantée", () => {
  it("prend l'enregistrement le plus proche, et chaque enregistrement existe", () => {
    for (let m = 36; m <= 88; m++) {
      const k = source(m);
      expect(existsSync(`public/audio/chant/${k}.mp3`)).toBe(true);
      if (m >= 38 && m <= 83) expect(Math.abs(m - k)).toBeLessThanOrEqual(1);
    }
  });
  it("boucle une note tenue sans saut", () => {
    const sr = 8000,
      x = Float32Array.from({ length: sr * 3.1 }, (_, i) => 0.03 * Math.sin((2 * Math.PI * 221.7 * i) / sr)),
      { o, debut, fin } = boucler(x, sr);
    expect(fin).toBeGreaterThan(debut + 1);
    const pente = Math.max(...Array.from({ length: 4000 }, (_, i) => Math.abs(o[9000 + i] - o[8999 + i])));
    expect(Math.abs(o[Math.round(debut * sr)] - o[o.length - 1])).toBeLessThan(pente * 1.3);
  });
});
