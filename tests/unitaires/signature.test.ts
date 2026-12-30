import { describe, expect, it } from "vitest";
import { dessin, ecrireTraits, MAX_TRACE, traceValide, traits } from "../../public/js/signature.js";

describe("signature tracée", () => {
  it("relit exactement ce qu'elle écrit", () => {
    const t = "M10 20L30 40L50 20M60 60";
    expect(ecrireTraits(traits(t))).toBe(t);
    expect(traits("")).toEqual([]);
  });
  it("dessine des courbes qui finissent au dernier point, et garde un point seul", () => {
    expect(dessin("M10 20L30 40L50 20")).toBe("M10,20Q30 40 50 20");
    expect(dessin("M60 60")).toBe("M60,60L60,60");
  });
  it("n'accepte que des traits dans le cadre", () => {
    expect(traceValide("M0 0L600 300")).toBe(true);
    for (const f of ["", "L1 1", "M1 1Z", "M601 1", "M1 301", 'M1 1" onload="x', null, "M1 1".repeat(MAX_TRACE)]) expect(traceValide(f)).toBe(false);
  });
});
