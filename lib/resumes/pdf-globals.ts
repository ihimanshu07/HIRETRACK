import "server-only";

/**
 * The browser graphics globals pdf.js expects to find.
 *
 * pdf.js is a browser library, so it assumes `DOMMatrix`, `ImageData` and
 * `Path2D` exist. On a server they do not, and it tries to borrow them from
 * `@napi-rs/canvas` — a native module that `pdf-parse` depends on. That
 * works locally and fails on Vercel, because pdf.js loads canvas through a
 * dynamic `require` inside a try/catch that Next's file tracing cannot see,
 * so the binary is never copied into the deployed bundle:
 *
 *     Cannot load "@napi-rs/canvas" package: Cannot find module
 *     Cannot polyfill `DOMMatrix`, rendering may be broken.
 *     ReferenceError: DOMMatrix is not defined
 *
 * The third line is fatal and happens while the module is still loading, so
 * every PDF upload in production failed before a single byte was parsed.
 *
 * Installing these three ourselves fixes it without shipping a 40 MB native
 * canvas build to a code path that never draws anything: HireTrack calls
 * `getText()` and nothing else, so rasterising is not a feature being given
 * up. The warnings go away too — pdf.js only polyfills what is missing.
 *
 * These are real implementations rather than throwing stubs, deliberately.
 * If some corner of the text pipeline does reach for a matrix, the honest
 * failure mode is slightly wrong glyph positions in extracted text, not a
 * crashed upload. `scripts/verify-resumes.ts` and the harness below check
 * extraction byte-for-byte with canvas hidden, which is what proves the text
 * does not depend on them.
 */

/** A 2D affine matrix: the subset of DOMMatrix pdf.js actually uses. */
class ServerDOMMatrix {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;

  constructor(init?: string | readonly number[]) {
    if (Array.isArray(init) && init.length >= 6) {
      [this.a, this.b, this.c, this.d, this.e, this.f] = init as number[];
      return;
    }

    if (typeof init === "string") {
      const numbers = init.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)?.map(Number) ?? [];

      if (numbers.length >= 6) {
        [this.a, this.b, this.c, this.d, this.e, this.f] = numbers;
      }
    }
  }

  // The 4x4 spellings, aliased onto the 2D values pdf.js sets.
  get m11() { return this.a; }
  get m12() { return this.b; }
  get m21() { return this.c; }
  get m22() { return this.d; }
  get m41() { return this.e; }
  get m42() { return this.f; }
  get is2D() { return true; }
  get isIdentity() {
    return this.a === 1 && this.b === 0 && this.c === 0 && this.d === 1 && this.e === 0 && this.f === 0;
  }

  static fromValues(a: number, b: number, c: number, d: number, e: number, f: number) {
    return new ServerDOMMatrix([a, b, c, d, e, f]);
  }

  multiply(other: ServerDOMMatrix): ServerDOMMatrix {
    return ServerDOMMatrix.fromValues(
      this.a * other.a + this.c * other.b,
      this.b * other.a + this.d * other.b,
      this.a * other.c + this.c * other.d,
      this.b * other.c + this.d * other.d,
      this.a * other.e + this.c * other.f + this.e,
      this.b * other.e + this.d * other.f + this.f,
    );
  }

  translate(tx = 0, ty = 0): ServerDOMMatrix {
    return this.multiply(ServerDOMMatrix.fromValues(1, 0, 0, 1, tx, ty));
  }

  scale(sx = 1, sy = sx): ServerDOMMatrix {
    return this.multiply(ServerDOMMatrix.fromValues(sx, 0, 0, sy, 0, 0));
  }

  rotate(degrees = 0): ServerDOMMatrix {
    const radians = (degrees * Math.PI) / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);

    return this.multiply(ServerDOMMatrix.fromValues(cos, sin, -sin, cos, 0, 0));
  }

  inverse(): ServerDOMMatrix {
    const determinant = this.a * this.d - this.b * this.c;

    // A singular matrix has no inverse; the spec returns a non-invertible
    // matrix of NaNs rather than throwing, and so does this.
    if (determinant === 0) {
      return new ServerDOMMatrix([NaN, NaN, NaN, NaN, NaN, NaN]);
    }

    return ServerDOMMatrix.fromValues(
      this.d / determinant,
      -this.b / determinant,
      -this.c / determinant,
      this.a / determinant,
      (this.c * this.f - this.d * this.e) / determinant,
      (this.b * this.e - this.a * this.f) / determinant,
    );
  }

  transformPoint(point: { x?: number; y?: number } = {}) {
    const x = point.x ?? 0;
    const y = point.y ?? 0;

    return { x: this.a * x + this.c * y + this.e, y: this.b * x + this.d * y + this.f, z: 0, w: 1 };
  }

  toString() {
    return `matrix(${this.a}, ${this.b}, ${this.c}, ${this.d}, ${this.e}, ${this.f})`;
  }
}

/** Pixel buffer. Complete: there is nothing else to an ImageData. */
class ServerImageData {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  readonly colorSpace = "srgb";

  constructor(
    first: number | Uint8ClampedArray,
    second?: number,
    third?: number,
  ) {
    if (typeof first === "number") {
      this.width = first;
      this.height = second ?? 0;
      this.data = new Uint8ClampedArray(this.width * this.height * 4);
      return;
    }

    this.data = first;
    this.width = second ?? 0;
    this.height = third ?? (this.width > 0 ? first.length / 4 / this.width : 0);
  }
}

/**
 * Path geometry, recorded and not rasterised.
 *
 * Every method is a no-op because a path is only ever consumed by a canvas,
 * and there is no canvas here. Nothing in the text pipeline builds one.
 */
class ServerPath2D {
  addPath() {}
  closePath() {}
  moveTo() {}
  lineTo() {}
  bezierCurveTo() {}
  quadraticCurveTo() {}
  arc() {}
  arcTo() {}
  ellipse() {}
  rect() {}
  roundRect() {}
}

/**
 * Define the three globals, once, and only where they are missing.
 *
 * Called before `pdf-parse` is imported — see `extract.ts`, where the import
 * is dynamic for exactly this reason. Because this runs first, these
 * implementations win even where `@napi-rs/canvas` is installed, and pdf.js
 * then skips its own polyfilling. That is intentional: the extracted text is
 * byte-for-byte the same either way, and deliberately not reaching for the
 * native build keeps one code path instead of two, the local one of which
 * would be the only one ever exercised.
 *
 * Anything the runtime itself provides is still left alone, so a future Node
 * that ships these natively would be used as-is.
 */
export function installPdfGlobals(): void {
  const target = globalThis as Record<string, unknown>;

  target.DOMMatrix ??= ServerDOMMatrix;
  target.DOMMatrixReadOnly ??= ServerDOMMatrix;
  target.ImageData ??= ServerImageData;
  target.Path2D ??= ServerPath2D;
}
